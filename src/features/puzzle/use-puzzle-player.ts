import { useCallback, useEffect, useRef, useState } from "react";

import { useNextPuzzle, useSavePuzzleAttempt, useStartPuzzleAttempt } from "@/api/puzzles";
import type { PuzzleAssignment, SaveAttemptResult } from "@/api/types";
import type { BoardMark, BoardMove, GalleryBoardHandle } from "@/features/puzzle/board/gallery-board";
import { useBoardFeedback } from "@/features/puzzle/board/use-board-feedback";
import {
  applyReply,
  applySetup,
  attemptCounters,
  createPuzzle,
  currentHint,
  MAX_HINTS_PER_MOVE,
  playerMoveCount,
  playMove,
  type PuzzleState,
  requestHint,
} from "@/features/puzzle/engine/puzzle-engine";

// Connects the puzzle engine to the board, the server and the feedback. Flow:
//   next_puzzle_for_chapter → start_puzzle_attempt (the server clock starts) → a short pause and the
//   setup move (≤ 1 s in all) → the player's turn → … → save_puzzle_attempt → result.

/** Pause before the setup move, so the player sees the position first. */
const SETUP_DELAY_MS = 300;
/** Pause between a correct move and the opponent's reply. */
const REPLY_DELAY_MS = 350;
/** How long a wrong move stays on the board before it is taken back. */
const WRONG_MOVE_MS = 450;
/** Pause between the solving move and the result. */
const RESULT_DELAY_MS = 650;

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
  const [marks, setMarks] = useState<BoardMark[]>([]);
  const [busy, setBusy] = useState(false);
  const [lastFeedback, setLastFeedback] = useState<MoveFeedback>(null);
  /** Grows on every wrong move (the screen shakes the board). */
  const [wrongCount, setWrongCount] = useState(0);
  const [result, setResult] = useState<SaveAttemptResult | null>(null);
  const [setupError, setSetupError] = useState<Error | null>(null);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const startRequested = useRef(false);

  const setEngine = useCallback((next: PuzzleState) => {
    engineRef.current = next;
    setEngineState(next);
  }, []);

  const later = useCallback((ms: number, action: () => void) => {
    timers.current.push(setTimeout(action, ms));
  }, []);

  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  // Start the attempt once the puzzle is known.
  useEffect(() => {
    if (!chapterId || !puzzle.data || startRequested.current) return;
    startRequested.current = true;
    start.mutate(chapterId, {
      onSuccess: (started) => {
        try {
          const state = createPuzzle({ startFen: started.start_fen, setupMove: started.setup_move, moves: started.moves });
          startedAtRef.current = Date.now();
          setAssignment(started);
          setEngine(state);
        } catch (error) {
          setSetupError(error instanceof Error ? error : new Error(String(error)));
        }
      },
    });
  }, [chapterId, puzzle.data, setEngine, start]);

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
          onError: () => onDone?.(null),
        },
      );
    },
    [assignment, save],
  );

  const onMove = useCallback(
    (move: BoardMove) => {
      const state = engineRef.current;
      if (!state) return;
      const outcome = playMove(state, move.uci);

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
    [feedback, finish, later, setEngine],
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
    hintsLeft: engine ? MAX_HINTS_PER_MOVE - engine.hintLevel : 0,
    canHint: status === "playing" && !busy && engine?.phase === "player" && engine.hintLevel < MAX_HINTS_PER_MOVE,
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
