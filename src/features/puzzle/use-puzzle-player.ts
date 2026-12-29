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
import { createBoardEvents } from "@/features/puzzle/board/effects/events";
import { createPuzzleEffects, type PuzzleEffects } from "@/features/puzzle/board/effects/puzzle-effects";
import { CELEBRATION_MS } from "@/features/puzzle/board/effects/timing";
import type { BoardMark, BoardMove, GalleryBoardHandle } from "@/features/puzzle/board/gallery-board";
import { moveSound } from "@/features/puzzle/board/move-sound";
import { useBoardFeedback } from "@/features/puzzle/board/use-board-feedback";
import {
  applyReply,
  applySetup,
  attemptCounters,
  createPuzzle,
  currentHint,
  hintsLeft,
  playerMoveCount,
  playMove,
  type PuzzleState,
  requestHint,
} from "@/features/puzzle/engine/puzzle-engine";
import { puzzleMemory } from "@/features/puzzle/puzzle-memory";
import { estimateLoss, hintFactor, placeAt } from "@/features/titles/title-rules";
import { track } from "@/lib/analytics";
import { isOnline } from "@/lib/network";

// Connects the puzzle engine to the board, the server and the feedback. Flow:
//   start_puzzle_attempt (assigns the puzzle, the server clock starts) → a short pause and the setup
//   move (≤ 1 s in all) → the player's turn → … → save_puzzle_attempt → result.
// Each player move is reported (record_puzzle_move). After 10 minutes without a move the server expires
// the attempt; the puzzle then starts over on a new attempt (same puzzle, new clock), when the app comes
// back to the foreground or when the server refuses a move or the save.
// With the board effects on (specs/019-board-effects) every moment is also published on `events`, the
// one stream the effects and their haptics listen to, and the solving move is celebrated: the save runs
// as before, the result waits until the celebration is over or skipped. Nothing else changes.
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

/** Pause before the setup move, so the player sees the position first. */
const SETUP_DELAY_MS = 300;
/** Pause between a correct move and the opponent's reply. */
const REPLY_DELAY_MS = 350;
/** How long a wrong move stays on the board before it is taken back. */
const WRONG_MOVE_MS = 450;
/** Pause between the solving move and the result. */
const RESULT_DELAY_MS = 650;
/** private.attempt_idle_limit (10 minutes), plus a margin for the move report's trip to the server. */
const IDLE_LIMIT_MS = 10 * 60_000 + 5_000;

function isExpired(error: unknown): boolean {
  return error instanceof RpcError && error.code === "attempt_expired";
}

export type MoveFeedback = "correct" | "wrong" | "alternative" | null;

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

function hintMarks(state: PuzzleState | null): BoardMark[] {
  const hint = state ? currentHint(state) : null;
  if (!hint) return [];
  return hint.level === 1
    ? [{ square: hint.from, tone: "hint" }]
    : [
        { square: hint.from, tone: "hint" },
        { square: hint.to, tone: "hintTarget" },
      ];
}

type OfflinePlay = { pack: OfflinePack; step: OfflinePackStep };

export function usePuzzlePlayer(
  chapterId: string | undefined,
  {
    effects = false,
    journey,
    rating = null,
  }: {
    effects?: boolean;
    /** The map as the player sees it (with the offline queue). */
    journey?: Journey;
    /** The player's rating, never shown: offline, the "give up?" question works out the loss from it. */
    rating?: number | null;
  } = {},
) {
  const start = useStartPuzzleAttempt();
  const save = useSavePuzzleAttempt();
  // With the effects on, the move haptics come with them (use-effect-haptics.ts).
  const feedback = useBoardFeedback({ moveHaptics: !effects });
  /** The board events, one stream for the screen's whole life. */
  const [events] = useState(createBoardEvents);
  /** Publishes the current puzzle's moments (one per attempt, as it keeps the combo). */
  const effectsRef = useRef<PuzzleEffects | null>(null);
  const effectsOnRef = useRef(effects);
  useEffect(() => {
    effectsOnRef.current = effects;
  }, [effects]);
  /** Runs `publish` only while the effects are on (the board's analysis is not done for nothing); true if it ran. */
  const fx = useCallback((publish: (puzzleEffects: PuzzleEffects) => void): boolean => {
    if (!effectsOnRef.current || !effectsRef.current) return false;
    publish(effectsRef.current);
    return true;
  }, []);

  const journeyRef = useRef(journey);
  useEffect(() => {
    journeyRef.current = journey;
  }, [journey]);
  /** Set when this visit plays from the pack. */
  const offlineRef = useRef<OfflinePlay | null>(null);
  const [unavailable, setUnavailable] = useState(false);
  /** Each player move (right or wrong), in ms from the start: the offline sync checks them. */
  const moveOffsetsRef = useRef<number[]>([]);

  const boardRef = useRef<GalleryBoardHandle>(null);
  const [assignment, setAssignment] = useState<PuzzleAssignment | null>(null);
  const [engine, setEngineState] = useState<PuzzleState | null>(null);
  const engineRef = useRef<PuzzleState | null>(null);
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
  const [marks, setMarks] = useState<BoardMark[]>([]);
  const [busy, setBusy] = useState(false);
  const [lastFeedback, setLastFeedback] = useState<MoveFeedback>(null);
  const [result, setResult] = useState<SaveAttemptResult | null>(null);
  /** The solving move's celebration is on screen (effects only). */
  const [celebrating, setCelebrating] = useState(false);
  const [setupError, setSetupError] = useState<Error | null>(null);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const startRequested = useRef(false);

  const setEngine = useCallback((next: PuzzleState | null) => {
    engineRef.current = next;
    setEngineState(next);
  }, []);

  const later = useCallback((ms: number, action: () => void) => {
    timers.current.push(setTimeout(action, ms));
  }, []);

  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  /** When the player's piece is on its square: now if it was dropped there, after the slide if tapped. */
  const onLanding = useCallback(
    (move: BoardMove, action: () => void) => {
      if (move.slideMs > 0) later(move.slideMs, action);
      else action();
    },
    [later],
  );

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
        const puzzle = createPuzzle({ startFen: started.start_fen, setupMove: started.setup_move, moves: started.moves, hintsBefore });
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
        effectsRef.current = createPuzzleEffects(events, { theme: started.theme_slug });
        setAssignment(started);
        setEngine(puzzle);
      } catch (error) {
        setSetupError(error instanceof Error ? error : new Error(String(error)));
      }
    },
    [events, setEngine],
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
    timers.current.forEach(clearTimeout);
    timers.current = [];
    fx((puzzleEffects) => puzzleEffects.reset());
    setCelebrating(false);
    save.reset();
    setEngine(null);
    setMarks([]);
    setBusy(false);
    setLastFeedback(null);
    setRestarted(true);
    beginOnline(chapterId);
  }, [beginOnline, chapterId, fx, save, setEngine]);

  // Back from the background after 10 minutes without a move: start over.
  useEffect(() => {
    const subscription = AppState.addEventListener("change", (next) => {
      const phase = engineRef.current?.phase;
      const lastMoveAt = lastMoveAtRef.current;
      if (next !== "active" || !phase || phase === "solved" || lastMoveAt === null || offlineRef.current) return;
      if (Date.now() - lastMoveAt >= IDLE_LIMIT_MS) restart(attemptIdRef.current);
    });
    return () => subscription.remove();
  }, [restart]);

  /** Reports a move; a refused one means the attempt expired. Other failures are ignored (the save decides). */
  const reportMove = useCallback((wrong: boolean) => {
    lastMoveAtRef.current = Date.now();
    if (startedAtRef.current !== null) moveOffsetsRef.current.push(Date.now() - startedAtRef.current);
    setRestarted(false);
    if (!assignment) return;
    if (wrong && stakes.state === "open") puzzleMemory.note(offlineStore().get().userId, assignment.puzzle_id, { mistake: true });
    if (offlineRef.current) return;
    const attemptId = assignment.attempt_id;
    (wrong ? recordWrongMove : recordPuzzleMove)(attemptId).catch((error: unknown) => {
      if (isExpired(error)) restart(attemptId);
    });
  }, [assignment, restart, stakes.state]);

  // The setup move, once the assigned puzzle's board is mounted: the first one, and the one that starts
  // over. An effect, not the board's onLayout: a board that comes back in the same place, at the same size,
  // has no new layout to report, and the puzzle that started over never got its setup move.
  useEffect(() => {
    const state = engineRef.current;
    const setupMove = state?.setupMove;
    if (!assignment || !state || state.phase !== "setup") return;
    setBusy(true);
    later(SETUP_DELAY_MS, () => {
      void (async () => {
        if (setupMove) {
          fx((puzzleEffects) => puzzleEffects.opponentMove(state.fen, setupMove));
          await boardRef.current?.playMove(setupMove);
          feedback.opponentMoved(moveSound(state.fen, setupMove));
        }
        setEngine(applySetup(state));
        setBusy(false);
      })();
    });
  }, [assignment]);

  const finish = useCallback(
    (status: "completed" | "abandoned", state: PuzzleState, onDone?: (result: SaveAttemptResult | null) => void) => {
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
        else if (stakes.state === "open") puzzleMemory.note(userId, puzzleId, { lost: true });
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
        const ended = status === "completed" || stakes.state === "open" ? offlineResult(before, play.pack, attempt, stakes.state) : null;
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
            const shown = !quit || saved.coins?.outcome === "loss" ? { ...saved, quit } : null;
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

  const onMove = useCallback(
    (move: BoardMove) => {
      const state = engineRef.current;
      if (!state) return;
      const outcome = playMove(state, move.uci);
      if (outcome.kind !== "illegal") reportMove(outcome.kind === "wrong");

      switch (outcome.kind) {
        case "illegal":
          boardRef.current?.reset(state.fen, { lastMove: state.lastMove });
          return;

        case "wrong":
          setEngine(outcome.state);
          setLastFeedback("wrong");
          onLanding(move, feedback.wrong);
          fx((puzzleEffects) => puzzleEffects.wrongMove(move));
          setMarks([
            ...hintMarks(outcome.state),
            { square: move.from, tone: "wrong" },
            { square: move.to, tone: "wrong" },
          ]);
          setBusy(true);
          later(WRONG_MOVE_MS, () => {
            boardRef.current?.reset(state.fen, { lastMove: state.lastMove, slideBack: { from: move.from, to: move.to } });
            setMarks(hintMarks(outcome.state));
            setBusy(false);
          });
          return;

        case "correct": {
          setEngine(outcome.state);
          setLastFeedback("correct");
          // The engine's streak counts like the combo: right moves in a row, from 0 after a wrong one.
          const sound = moveSound(move.fenBefore, move.uci, outcome.state.streak);
          onLanding(move, () => feedback.correct(sound));
          fx((puzzleEffects) => puzzleEffects.playerMove(move, false));
          setMarks([{ square: move.to, tone: "correct" }]);
          setBusy(true);
          later(REPLY_DELAY_MS, () => {
            void (async () => {
              fx((puzzleEffects) => puzzleEffects.opponentMove(outcome.state.fen, outcome.reply));
              await boardRef.current?.playMove(outcome.reply);
              feedback.opponentMoved(moveSound(outcome.state.fen, outcome.reply));
              setEngine(applyReply(outcome.state));
              setMarks([]);
              setBusy(false);
            })();
          });
          return;
        }

        case "solved": {
          setEngine(outcome.state);
          setLastFeedback(outcome.alternative ? "alternative" : "correct");
          onLanding(move, feedback.solved);
          const celebrated = fx((puzzleEffects) => puzzleEffects.playerMove(move, true));
          setMarks([{ square: move.to, tone: "correct" }]);
          setBusy(true);
          // The scene, then the other side giving up, from the moment the piece lands.
          if (celebrated) {
            setCelebrating(true);
            later(move.slideMs + CELEBRATION_MS, () => setCelebrating(false));
          }
          later(RESULT_DELAY_MS, () => finish("completed", outcome.state));
          return;
        }
      }
    },
    [feedback, finish, fx, later, onLanding, reportMove, setEngine],
  );

  const hint = useCallback(() => {
    const state = engineRef.current;
    const next = state ? requestHint(state) : null;
    if (!next) return;
    setEngine(next.state);
    setMarks(hintMarks(next.state));
    feedback.hint();
    if (!assignment || stakes.state !== "open") return;
    const { hintCount } = next.state;
    puzzleMemory.note(offlineStore().get().userId, assignment.puzzle_id, { hints: hintCount });
    if (!offlineRef.current) recordHint(assignment.attempt_id, hintCount).catch(() => undefined);
  }, [assignment, feedback, setEngine, stakes.state]);

  /** Records the attempt as abandoned (the caller confirms first). onLeave: there is no result to show. */
  const abandon = useCallback(
    (onLeave: () => void) => {
      const state = engineRef.current;
      if (!state || result) {
        onLeave();
        return;
      }
      setBusy(true);
      finish("abandoned", state, (ended) => {
        if (!ended) onLeave();
      });
    },
    [finish, result],
  );

  /** Ends the celebration now: the result shows as soon as it is saved. */
  const skipCelebration = useCallback(() => {
    if (!celebrating) return;
    setCelebrating(false);
    fx((puzzleEffects) => puzzleEffects.reset());
  }, [celebrating, fx]);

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
    /** Board events for the effects (published only while they are on). */
    events,
    error: start.error ?? setupError ?? save.error,
    assignment,
    /** This visit plays from the offline pack. */
    offline: offlineRef.current !== null,
    engine,
    boardRef,
    marks,
    /** The player may move. */
    interactive: status === "playing" && !busy && engine?.phase === "player",
    lastFeedback,
    restarted,
    /** Hints left in this puzzle (two in all). */
    hintsLeft: engine ? hintsLeft(engine) : 0,
    canHint: status === "playing" && !busy && engine !== null && requestHint(engine) !== null,
    movesFound: engine?.correctMoveCount ?? 0,
    movesTotal: engine ? playerMoveCount(engine) : 0,
    result,
    saveFailed: save.isError && !result,
    retrySave: () => engineRef.current?.phase === "solved" && finish("completed", engineRef.current),
    onMove,
    hint,
    abandon,
    skipCelebration,
  };
}
