import { useCallback, useEffect, useRef, useState } from "react";
import { AppState } from "react-native";

import { RpcError } from "@/api/errors";
import { recordPuzzleMove, useNextPuzzle, useSavePuzzleAttempt, useStartPuzzleAttempt } from "@/api/puzzles";
import type { PuzzleAssignment, SaveAttemptResult } from "@/api/types";
import type { BoardMark, BoardMove, GalleryBoardHandle } from "@/features/puzzle/board/gallery-board";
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

// Connects the puzzle engine to the board, the server and the feedback. Flow:
//   next_puzzle_for_chapter → start_puzzle_attempt (the server clock starts) → a short pause and the
//   setup move (≤ 1 s in all) → the player's turn → … → save_puzzle_attempt → result.
// Each player move is reported (record_puzzle_move). After 10 minutes without a move the server expires
// the attempt; the puzzle then starts over on a new attempt (same puzzle, new clock), when the app comes
// back to the foreground or when the server refuses a move or the save.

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
  /** The board is shown; the setup move is about to be played. */
  | "intro"
  | "playing"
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

export function usePuzzlePlayer(chapterId: string | undefined) {
  const puzzle = useNextPuzzle(chapterId ?? null);
  const start = useStartPuzzleAttempt();
  const save = useSavePuzzleAttempt();
  const feedback = useBoardFeedback();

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
  const [marks, setMarks] = useState<BoardMark[]>([]);
  const [busy, setBusy] = useState(false);
  const [lastFeedback, setLastFeedback] = useState<MoveFeedback>(null);
  /** Grows on every wrong move (the screen shakes the board). */
  const [wrongCount, setWrongCount] = useState(0);
  const [result, setResult] = useState<SaveAttemptResult | null>(null);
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

  /** start_puzzle_attempt, then a fresh engine. On an expired attempt the server returns a new one. */
  const begin = useCallback(
    (id: string) => {
      start.mutate(id, {
        onSuccess: (started) => {
          restartingRef.current = false;
          try {
            const state = createPuzzle({ startFen: started.start_fen, setupMove: started.setup_move, moves: started.moves });
            startedAtRef.current = Date.now();
            lastMoveAtRef.current = Date.now();
            attemptIdRef.current = started.attempt_id;
            setAssignment(started);
            setEngine(state);
          } catch (error) {
            setSetupError(error instanceof Error ? error : new Error(String(error)));
          }
        },
        onError: () => {
          restartingRef.current = false;
        },
      });
    },
    [setEngine, start],
  );

  // Start the attempt once the puzzle is known.
  useEffect(() => {
    if (!chapterId || !puzzle.data || startRequested.current) return;
    startRequested.current = true;
    begin(chapterId);
  }, [begin, chapterId, puzzle.data]);

  /** The attempt expired: the same puzzle from the start, on the new attempt the server opens. */
  const restart = useCallback((expiredAttemptId: string | null) => {
    if (!chapterId || restartingRef.current || expiredAttemptId !== attemptIdRef.current) return;
    restartingRef.current = true;
    timers.current.forEach(clearTimeout);
    timers.current = [];
    save.reset();
    setEngine(null);
    setMarks([]);
    setBusy(false);
    setLastFeedback(null);
    setRestarted(true);
    begin(chapterId);
  }, [begin, chapterId, save, setEngine]);

  // Back from the background after 10 minutes without a move: start over.
  useEffect(() => {
    const subscription = AppState.addEventListener("change", (next) => {
      const phase = engineRef.current?.phase;
      const lastMoveAt = lastMoveAtRef.current;
      if (next !== "active" || !phase || phase === "solved" || lastMoveAt === null) return;
      if (Date.now() - lastMoveAt >= IDLE_LIMIT_MS) restart(attemptIdRef.current);
    });
    return () => subscription.remove();
  }, [restart]);

  /** Reports a move; a refused one means the attempt expired. Other failures are ignored (the save decides). */
  const reportMove = useCallback(() => {
    lastMoveAtRef.current = Date.now();
    setRestarted(false);
    if (!assignment) return;
    const attemptId = assignment.attempt_id;
    recordPuzzleMove(attemptId).catch((error: unknown) => {
      if (isExpired(error)) restart(attemptId);
    });
  }, [assignment, restart]);

  // The setup move, once the board is on screen.
  const onBoardReady = useCallback(() => {
    const state = engineRef.current;
    if (!state || state.phase !== "setup") return;
    setBusy(true);
    later(SETUP_DELAY_MS, () => {
      void (async () => {
        if (state.setupMove) await boardRef.current?.playMove(state.setupMove);
        feedback.opponentMoved();
        setEngine(applySetup(state));
        setBusy(false);
      })();
    });
  }, [feedback, later, setEngine]);

  const finish = useCallback(
    (status: "completed" | "abandoned", state: PuzzleState, onDone?: (result: SaveAttemptResult | null) => void) => {
      if (!assignment || startedAtRef.current === null) {
        onDone?.(null);
        return;
      }
      save.mutate(
        {
          attemptId: assignment.attempt_id,
          status,
          clientDurationMs: Date.now() - startedAtRef.current,
          ...attemptCounters(state),
        },
        {
          onSuccess: (saved) => {
            if (status === "completed") setResult(saved);
            onDone?.(saved);
          },
          onError: (error) => {
            if (isExpired(error) && status === "completed") restart(assignment.attempt_id);
            onDone?.(null);
          },
        },
      );
    },
    [assignment, restart, save],
  );

  const onMove = useCallback(
    (move: BoardMove) => {
      const state = engineRef.current;
      if (!state) return;
      const outcome = playMove(state, move.uci);
      if (outcome.kind !== "illegal") reportMove();

      switch (outcome.kind) {
        case "illegal":
          boardRef.current?.reset(state.fen, { lastMove: state.lastMove });
          return;

        case "wrong":
          setEngine(outcome.state);
          setLastFeedback("wrong");
          setWrongCount((n) => n + 1);
          feedback.wrong();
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

        case "correct":
          setEngine(outcome.state);
          setLastFeedback("correct");
          feedback.correct();
          setMarks([{ square: move.to, tone: "correct" }]);
          setBusy(true);
          later(REPLY_DELAY_MS, () => {
            void (async () => {
              await boardRef.current?.playMove(outcome.reply);
              feedback.opponentMoved();
              setEngine(applyReply(outcome.state));
              setMarks([]);
              setBusy(false);
            })();
          });
          return;

        case "solved":
          setEngine(outcome.state);
          setLastFeedback(outcome.alternative ? "alternative" : "correct");
          feedback.solved();
          setMarks([{ square: move.to, tone: "correct" }]);
          setBusy(true);
          later(RESULT_DELAY_MS, () => finish("completed", outcome.state));
          return;
      }
    },
    [feedback, finish, later, reportMove, setEngine],
  );

  const hint = useCallback(() => {
    const state = engineRef.current;
    const next = state ? requestHint(state) : null;
    if (!next) return;
    setEngine(next.state);
    setMarks(hintMarks(next.state));
    feedback.hint();
  }, [feedback, setEngine]);

  /** Records the attempt as abandoned (the caller confirms first). */
  const abandon = useCallback(
    (onDone: () => void) => {
      const state = engineRef.current;
      if (!state || result) {
        onDone();
        return;
      }
      setBusy(true);
      finish("abandoned", state, () => onDone());
    },
    [finish, result],
  );

  const status: PuzzlePlayerStatus = result
    ? "result"
    : save.isPending
      ? "saving"
      : puzzle.isError || start.isError || setupError
        ? "error"
        : !engine
          ? "loading"
          : engine.phase === "setup"
            ? "intro"
            : "playing";

  return {
    status,
    error: puzzle.error ?? start.error ?? setupError ?? save.error,
    assignment,
    engine,
    boardRef,
    marks,
    /** The player may move. */
    interactive: status === "playing" && !busy && engine?.phase === "player",
    lastFeedback,
    wrongCount,
    restarted,
    /** Hints left in this puzzle (two in all). */
    hintsLeft: engine ? hintsLeft(engine) : 0,
    canHint: status === "playing" && !busy && engine !== null && requestHint(engine) !== null,
    movesFound: engine?.correctMoveCount ?? 0,
    movesTotal: engine ? playerMoveCount(engine) : 0,
    result,
    saveFailed: save.isError && !result,
    retrySave: () => engineRef.current?.phase === "solved" && finish("completed", engineRef.current),
    onBoardReady,
    onMove,
    hint,
    abandon,
  };
}
