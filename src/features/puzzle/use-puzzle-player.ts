import * as Crypto from "expo-crypto";
import { useCallback, useEffect, useRef, useState } from "react";
import { AppState } from "react-native";

import { RpcError } from "@/api/errors";
import { recordHint, recordPuzzleMove, recordWrongMove, useSavePuzzleAttempt, useStartPuzzleAttempt } from "@/api/puzzles";
import type { BrushState, Journey, PuzzleAssignment, SaveAttemptResult } from "@/api/types";
import { offlineAssignment, offlineResult, queuedAttempt } from "@/features/offline/offline-attempt";
import { packStep, playMode } from "@/features/offline/pack-rules";
import { offlineStore } from "@/features/offline/store";
import { syncNow } from "@/features/offline/sync";
import type { OfflinePack, OfflinePackStep } from "@/features/offline/types";
import {
  attemptCounters,
  countedHints,
  createPuzzle,
  hintsLeft,
  moreHintsOf,
  NO_MORE_HINTS,
  type PuzzleState,
} from "@/features/puzzle/engine/puzzle-engine";
import { puzzleMemory } from "@/features/puzzle/puzzle-memory";
import { hasSolvedTheme } from "@/features/puzzle/puzzle-status";
import { useLinePlayer } from "@/features/puzzle/use-line-player";
import { estimateLoss, hintFactor, placeAt } from "@/features/titles/title-rules";
import { track } from "@/lib/analytics";
import { isOnline } from "@/lib/network";

// A step's puzzle: use-line-player.ts plays it on the board; here it is started, saved, queued offline and
// started over. Flow:
//   start_puzzle_attempt (assigns the puzzle, the server clock starts) → a short pause and the setup
//   move (≤ 1 s in all) → the player's turn → … → save_puzzle_attempt → result.
// Each player move is reported (record_puzzle_move). After 10 minutes without a move the server expires
// the attempt; the puzzle then starts over on a new attempt (same puzzle, new clock), when the app comes
// back to the foreground or when the server refuses a move or the save.
// With the board effects on (specs/019-board-effects) the solving move is celebrated: the save runs as
// before, the result waits until the celebration is over or skipped. Nothing else changes.
// Offline (specs/030-offline-play) the step is played from the downloaded pack: its reserved puzzle, an
// attempt id of the app's own, no move reports and no idle restart; the end goes to the offline queue
// and the result shows what is known until the sync (the tile, the next step). Online with solves still
// waiting, the queue syncs first, and the step is played from the pack if some are left. A step the pack
// does not hold cannot be played offline ("unavailable"). A save that fails because the connection went
// mid-puzzle goes to the queue too, if the pack holds the step.
// Brushes (specs/035-title-bar): a wrong move and a hint are reported as they happen (record_wrong_move,
// record_hint) and kept on the device, so closing the app does not undo them: the hints of a visit that
// never ended count towards the puzzle's two. A puzzle given up while it could still cost brushes
// ends on the result screen like a solve; otherwise giving up just leaves.
// A puzzle nobody has touched, on this visit or an earlier one, is left without a word to the server or the
// queue (specs/040-puzzle-screen-polish): its attempt stays open and the step opens on it again. A player out
// of hints gets more after three wrong moves; those, and the way to them, are kept on the device only.

/** private.attempt_idle_limit (10 minutes), plus a margin for the move report's trip to the server. */
const IDLE_LIMIT_MS = 10 * 60_000 + 5_000;
/** How long a wrong move stays: long enough to see what was wrong with it. */
export const PUZZLE_WRONG_MOVE_MS = 800;
/** Without the board effects: how long "Solved! That was a fork." can be read before the result. */
export const SOLVED_READ_MS = 2000;

function isExpired(error: unknown): boolean {
  return error instanceof RpcError && error.code === "attempt_expired";
}

export type PuzzlePlayerStatus =
  | "loading"
  | "error"
  /** Offline, and the pack does not hold this step: it waits for the connection. */
  | "unavailable"
  /** The board is shown; the setup move is about to be played. */
  | "intro"
  | "playing"
  /** Solved, with the board effects on: the celebration plays, the save runs behind it. */
  | "celebrating"
  | "saving"
  | "result";

type OfflinePlay = { pack: OfflinePack; step: OfflinePackStep };

export function usePuzzlePlayer(
  chapterId: string | undefined,
  {
    effects = false,
    quietSetup = false,
    journey,
    rating = null,
  }: {
    effects?: boolean;
    /** The opponent's first move makes no sound. */
    quietSetup?: boolean;
    /** The map as the player sees it (with the offline queue). */
    journey?: Journey;
    /** The player's rating, never shown: offline, the "give up?" question works out the loss from it. */
    rating?: number | null;
  } = {},
) {
  const start = useStartPuzzleAttempt();
  const save = useSavePuzzleAttempt();
  const [assignment, setAssignment] = useState<PuzzleAssignment | null>(null);
  const line = useLinePlayer({
    effects,
    quietSetup,
    wrongMoveMs: PUZZLE_WRONG_MOVE_MS,
    solvedReadMs: hasSolvedTheme(assignment?.theme_slug) ? SOLVED_READ_MS : 0,
    onPlayed: (wrong, _move, state) => reportMove(wrong, state),
    onHint: (state) => rememberHint(state),
    onSolved: (state) => finish("completed", state),
  });
  const { begin: beginLine, clear: clearLine, engineRef } = line;

  const journeyRef = useRef(journey);
  useEffect(() => {
    journeyRef.current = journey;
  }, [journey]);
  /** Set when this visit plays from the pack. */
  const offlineRef = useRef<OfflinePlay | null>(null);
  const [unavailable, setUnavailable] = useState(false);
  /** Each player move (right or wrong), in ms from the start: the offline sync checks them. */
  const moveOffsetsRef = useRef<number[]>([]);

  /** A move was made or a hint taken in this puzzle, on this visit or an earlier one that never ended. */
  const [touched, setTouched] = useState(false);
  const startedAtRef = useRef<number | null>(null);
  /** When the player last moved (or the attempt started): the idle clock. */
  const lastMoveAtRef = useRef<number | null>(null);
  /** The puzzle started over after an idle attempt expired (until the next move). */
  const [restarted, setRestarted] = useState(false);
  const restartingRef = useRef(false);
  /** The live attempt, so a late "expired" answer about an older one is ignored. */
  const attemptIdRef = useRef<string | null>(null);
  /** What the puzzle can still do to the brushes, as it was when this visit started. */
  const [stakes, setStakes] = useState<{ state: BrushState; hadMistake: boolean }>({ state: "open", hadMistake: false });
  const [result, setResult] = useState<SaveAttemptResult | null>(null);
  const [setupError, setSetupError] = useState<Error | null>(null);
  const startRequested = useRef(false);

  /** A fresh engine on the assigned puzzle. */
  const onStarted = useCallback(
    (started: PuzzleAssignment, offline: boolean) => {
      track("puzzle_started", { puzzle_rating: started.puzzle_rating, theme: started.theme_slug, restart: restartingRef.current, offline });
      restartingRef.current = false;
      try {
        const remembered = puzzleMemory.get(offlineStore().get().userId, started.puzzle_id);
        const state = started.brush_state ?? (remembered.lost ? "lost" : "open");
        const hadMistake = started.had_mistake === true || remembered.mistake === true;
        const hintsKept = remembered.hints ?? 0;
        // Only while they can matter: a replay, or a puzzle lost before, starts with its hints whole.
        const hintsBefore = state === "open" ? Math.max(started.hints_taken ?? 0, hintsKept) : 0;
        const puzzle = createPuzzle({
          startFen: started.start_fen,
          setupMove: started.setup_move,
          moves: started.moves,
          hintsBefore,
          moreHints: (state === "open" && remembered.more) || NO_MORE_HINTS,
        });
        if (remembered.touched || (state === "open" && (hadMistake || hintsBefore > 0))) setTouched(true);
        startedAtRef.current = Date.now();
        lastMoveAtRef.current = Date.now();
        moveOffsetsRef.current = [];
        attemptIdRef.current = started.attempt_id;
        setStakes({ state, hadMistake });
        // What the server never heard of (it happened offline, or the report was lost): told now.
        if (!offline && state === "open") {
          if (remembered.mistake && started.had_mistake === false) recordWrongMove(started.attempt_id).catch(() => undefined);
          if (started.hints_taken !== undefined && hintsKept > started.hints_taken) {
            recordHint(started.attempt_id, hintsKept).catch(() => undefined);
          }
        }
        setAssignment(started);
        beginLine(puzzle);
      } catch (error) {
        setSetupError(error instanceof Error ? error : new Error(String(error)));
      }
    },
    [beginLine],
  );

  /** start_puzzle_attempt, then a fresh engine. On an expired attempt the server returns a new one. */
  const beginOnline = useCallback(
    (id: string) => {
      offlineRef.current = null;
      start.mutate(id, {
        onSuccess: (started) => onStarted(started, false),
        onError: () => {
          restartingRef.current = false;
        },
      });
    },
    [onStarted, start],
  );

  /** The step from the pack, or online, or not at all (see the header). */
  const begin = useCallback(
    (id: string) => {
      const choose = () => {
        const { pack, queue } = offlineStore().get();
        const step = packStep(pack, id);
        const mode = playMode(isOnline(), queue.length, step);
        if (mode === "online") beginOnline(id);
        else if (mode === "unavailable" || !pack || !step) setUnavailable(true);
        else {
          offlineRef.current = { pack, step };
          onStarted(offlineAssignment(step, Crypto.randomUUID(), new Date()), true);
        }
      };
      // Online with solves waiting: they go first, so the server knows where the player is.
      if (isOnline() && offlineStore().get().queue.length > 0) void syncNow().catch(() => undefined).then(choose);
      else choose();
    },
    [beginOnline, onStarted],
  );

  // One attempt per visit.
  useEffect(() => {
    if (!chapterId || startRequested.current) return;
    startRequested.current = true;
    begin(chapterId);
  }, [begin, chapterId]);

  /** The attempt expired: the same puzzle from the start, on the new attempt the server opens. */
  const restart = useCallback((expiredAttemptId: string | null) => {
    if (!chapterId || restartingRef.current || expiredAttemptId !== attemptIdRef.current) return;
    restartingRef.current = true;
    clearLine();
    save.reset();
    setRestarted(true);
    beginOnline(chapterId);
  }, [beginOnline, chapterId, clearLine, save]);

  // Back from the background after 10 minutes without a move: start over.
  useEffect(() => {
    const subscription = AppState.addEventListener("change", (next) => {
      const phase = engineRef.current?.phase;
      const lastMoveAt = lastMoveAtRef.current;
      if (next !== "active" || !phase || phase === "solved" || lastMoveAt === null || offlineRef.current) return;
      if (Date.now() - lastMoveAt >= IDLE_LIMIT_MS) restart(attemptIdRef.current);
    });
    return () => subscription.remove();
  }, [engineRef, restart]);

  /** Reports a move; a refused one means the attempt expired. Other failures are ignored (the save decides). */
  const reportMove = useCallback((wrong: boolean, state: PuzzleState) => {
    lastMoveAtRef.current = Date.now();
    if (startedAtRef.current !== null) moveOffsetsRef.current.push(Date.now() - startedAtRef.current);
    setRestarted(false);
    setTouched(true);
    if (!assignment) return;
    puzzleMemory.note(offlineStore().get().userId, assignment.puzzle_id, {
      touched: true,
      ...(wrong && stakes.state === "open" ? { mistake: true, more: moreHintsOf(state) } : null),
    });
    if (offlineRef.current) return;
    const attemptId = assignment.attempt_id;
    (wrong ? recordWrongMove : recordPuzzleMove)(attemptId).catch((error: unknown) => {
      if (isExpired(error)) restart(attemptId);
    });
  }, [assignment, restart, stakes.state]);

  /** onDone gets the result the screen now shows; null: it shows none. `silent`: it shows none whatever the save says. */
  const finish = useCallback(
    (status: "completed" | "abandoned", state: PuzzleState, onDone?: (result: SaveAttemptResult | null) => void, silent = false) => {
      if (!assignment || startedAtRef.current === null) {
        onDone?.(null);
        return;
      }
      const counters = attemptCounters(state);
      const startedAt = startedAtRef.current;
      const { puzzle_id: puzzleId } = assignment;
      /** The attempt has ended here: a solve leaves nothing to remember, giving up spends the puzzle. */
      const remember = () => {
        const { userId } = offlineStore().get();
        if (status === "completed") puzzleMemory.forget(userId, puzzleId);
        else puzzleMemory.gaveUp(userId, puzzleId, stakes.state === "open");
      };

      /** To the offline queue; a solve shows what is known until the sync. */
      const queue = (play: OfflinePlay, clientAttemptId: string) => {
        const now = Date.now();
        const attempt = queuedAttempt(play.pack, play.step, {
          clientAttemptId,
          status,
          durationMs: now - startedAt,
          finishedAt: new Date(now),
          moveOffsetsMs: moveOffsetsRef.current,
          ...counters,
          mistakeBefore: stakes.hadMistake,
          hintsBefore: state.hintsBefore,
        });
        // The map before this one, for the tiles it opens.
        const before = journeyRef.current;
        offlineStore().enqueue(attempt);
        remember();
        track("puzzle_finished", {
          result: status === "completed" ? "solved" : "abandoned",
          clean: counters.wrongMoveCount === 0 && counters.hintCount === 0,
          duration_ms: attempt.durationMs,
          hint_count: counters.hintCount,
          wrong_move_count: counters.wrongMoveCount,
          coins: 0,
          first_solve: status === "completed",
          offline: true,
        });
        // Giving up shows a result only while it could cost brushes.
        const ended = !silent && (status === "completed" || stakes.state === "open") ? offlineResult(before, play.pack, attempt, stakes.state) : null;
        if (ended) setResult(ended);
        onDone?.(ended);
      };

      if (offlineRef.current) {
        queue(offlineRef.current, assignment.attempt_id);
        return;
      }

      save.mutate(
        {
          attemptId: assignment.attempt_id,
          status,
          clientDurationMs: Date.now() - startedAtRef.current,
          ...counters,
        },
        {
          onSuccess: (saved) => {
            track("puzzle_finished", {
              result: status === "completed" ? "solved" : "abandoned",
              clean: saved.clean ?? false,
              duration_ms: saved.duration_ms ?? 0,
              hint_count: counters.hintCount,
              wrong_move_count: counters.wrongMoveCount,
              coins: saved.coins?.total ?? 0,
              first_solve: saved.chapter_completed ?? false,
              offline: false,
            });
            remember();
            const lost = saved.coins?.lost ?? 0;
            if (lost > 0) {
              const rules = journeyRef.current?.brush_rules;
              track("brush_lost", { amount: lost, level: rules && saved.balance ? placeAt(saved.balance.after, rules).level : 0 });
            }
            const quit = status === "abandoned";
            const shown = !silent && (!quit || saved.coins?.outcome === "loss") ? { ...saved, quit } : null;
            if (shown) setResult(shown);
            onDone?.(shown);
          },
          onError: (error) => {
            if (isExpired(error) && status === "completed") {
              restart(assignment.attempt_id);
              onDone?.(null);
              return;
            }
            // The connection went mid-puzzle: the attempt waits in the queue, if the pack holds the step.
            const { pack } = offlineStore().get();
            const step = chapterId ? packStep(pack, chapterId) : null;
            if (!isOnline() && pack && step && step.puzzle.puzzle_id === assignment.puzzle_id) {
              save.reset();
              queue({ pack, step }, Crypto.randomUUID());
              return;
            }
            onDone?.(null);
          },
        },
      );
    },
    [assignment, chapterId, restart, save, stakes],
  );

  /** On the device and on the server, so closing the app does not undo it. */
  const rememberHint = useCallback(
    (state: PuzzleState) => {
      setTouched(true);
      if (!assignment) return;
      const { userId } = offlineStore().get();
      if (stakes.state !== "open") {
        puzzleMemory.note(userId, assignment.puzzle_id, { touched: true });
        return;
      }
      const hints = countedHints(state);
      const more = moreHintsOf(state);
      puzzleMemory.note(userId, assignment.puzzle_id, { touched: true, hints, more });
      // The hints beyond the puzzle's own are not the server's business: it takes two at most.
      if (!offlineRef.current && more.taken === 0) recordHint(assignment.attempt_id, hints).catch(() => undefined);
    },
    [assignment, stakes.state],
  );

  /** Records the attempt as abandoned (the caller confirms first). onLeave: there is no result to show. `silent`: never show one. */
  const abandon = useCallback(
    (onLeave: () => void, { silent = false }: { silent?: boolean } = {}) => {
      const state = engineRef.current;
      if (!state || result) {
        onLeave();
        return;
      }
      const onDone = (ended: SaveAttemptResult | null) => {
        if (!ended) onLeave();
      };
      finish("abandoned", state, onDone, silent);
    },
    [engineRef, finish, result],
  );

  const { engine, celebrating } = line;
  const status: PuzzlePlayerStatus = celebrating
    ? "celebrating"
    : result
      ? "result"
      : save.isPending
        ? "saving"
        : unavailable
          ? "unavailable"
          : start.isError || setupError
            ? "error"
            : !engine
              ? "loading"
              : engine.phase === "setup"
                ? "intro"
                : "playing";

  // What the puzzle can still do to the brushes: the hint button's note, the "give up?" question.
  const rules = journey?.brush_rules;
  const mistaken = stakes.hadMistake || (engine?.wrongMoveCount ?? 0) > 0;
  const hintKeeps = stakes.state === "open" && !mistaken && engine ? hintFactor(engine.hintCount, rules) : null;
  const abandonLoss = (() => {
    if (!assignment || stakes.state !== "open") return null;
    if (assignment.brush_loss !== undefined) return { amount: assignment.brush_loss, about: false };
    if (!rules || !journey || rating === null) return null;
    return { amount: estimateLoss(journey.player.coins, rating, assignment.puzzle_rating, rules), about: true };
  })();

  return {
    status,
    /** The share of the brushes left after the next hint (0.5, 0); null: no note on the button. */
    hintKeeps,
    /** Brushes giving up takes (about: worked out offline); null when it takes none. */
    abandonLoss: abandonLoss && abandonLoss.amount > 0 ? abandonLoss : null,
    events: line.events,
    error: start.error ?? setupError ?? save.error,
    assignment,
    /** This visit plays from the offline pack. */
    offline: offlineRef.current !== null,
    engine,
    boardRef: line.boardRef,
    marks: line.marks,
    /** The player may move. */
    interactive: status === "playing" && line.interactive,
    lastFeedback: line.lastFeedback,
    lastHint: line.lastHint,
    restarted,
    /** Nobody has moved or taken a hint in this puzzle: it can be left without asking, and stays as it is. */
    untouched: !touched,
    /** Hints left in this puzzle (two, and two more each time the player is stuck without). */
    hintsLeft: engine ? hintsLeft(engine) : 0,
    canHint: status === "playing" && line.canHint,
    movesFound: line.movesFound,
    movesTotal: line.movesTotal,
    result,
    saveFailed: save.isError && !result,
    retrySave: () => engineRef.current?.phase === "solved" && finish("completed", engineRef.current),
    onMove: line.onMove,
    hint: line.hint,
    abandon,
    /** Ends the celebration now: the result shows as soon as it is saved. */
    skipCelebration: line.skipCelebration,
  };
}
