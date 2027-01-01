import { useCallback, useEffect, useRef, useState } from "react";

import { createBoardEvents } from "@/features/puzzle/board/effects/events";
import { createPuzzleEffects, type PuzzleEffects } from "@/features/puzzle/board/effects/puzzle-effects";
import { CELEBRATION_MS } from "@/features/puzzle/board/effects/timing";
import type { BoardMark, BoardMove, GalleryBoardHandle } from "@/features/puzzle/board/gallery-board";
import { moveSound } from "@/features/puzzle/board/move-sound";
import { useBoardFeedback } from "@/features/puzzle/board/use-board-feedback";
import {
  applyReply,
  applySetup,
  currentHint,
  playerMoveCount,
  playMove,
  type PuzzleState,
  requestHint,
} from "@/features/puzzle/engine/puzzle-engine";
import type { Uci } from "@/features/puzzle/engine/uci";

// Plays one line (puzzle-engine.ts) on the board: the setup move, the verdict on each move of the player,
// the replies, the hints, with their sounds, marks and effects. Where the line comes from and what its end
// means is the caller's: the steps' puzzles (use-puzzle-player.ts) start, save and queue their attempts.
// With the board effects on (specs/019-board-effects) every moment is also published on `events`, the one
// stream the effects and their haptics listen to, and the solving move is celebrated (`celebrating`).

/** Pause before the setup move, so the player sees the position first. */
const SETUP_DELAY_MS = 300;
/** Pause between a correct move and the opponent's reply. */
export const REPLY_DELAY_MS = 350;
/** How long a wrong move stays on the board before it is taken back. */
export const WRONG_MOVE_MS = 450;
/** Pause between the solving move and onSolved. */
const RESULT_DELAY_MS = 650;

export type MoveFeedback = "correct" | "wrong" | "alternative" | null;

type LinePlayerOptions = {
  /** The board effects are on. */
  effects: boolean;
  /** The setup move makes no sound. */
  quietSetup?: boolean;
  /** The player made a legal move, right or wrong; before anything is shown. */
  onPlayed?: (wrong: boolean, move: Uci) => void;
  /** A hint was taken; the line's hints so far. */
  onHint?: (hintCount: number) => void;
  /** The line is solved, a moment after its last move. */
  onSolved: (state: PuzzleState) => void;
};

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

export function useLinePlayer({ effects, quietSetup = false, ...handlers }: LinePlayerOptions) {
  const handlersRef = useRef(handlers);
  useEffect(() => {
    handlersRef.current = handlers;
  });
  // With the effects on, the move haptics come with them (use-effect-haptics.ts).
  const feedback = useBoardFeedback({ moveHaptics: !effects });
  /** The board events, one stream for the screen's whole life. */
  const [events] = useState(createBoardEvents);
  /** Publishes the current line's moments (one per line, as it keeps the combo). */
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

  const boardRef = useRef<GalleryBoardHandle>(null);
  const [engine, setEngineState] = useState<PuzzleState | null>(null);
  /** The same state for the handlers, which can run before a render. */
  const engineRef = useRef<PuzzleState | null>(null);
  const [marks, setMarks] = useState<BoardMark[]>([]);
  const [busy, setBusy] = useState(false);
  const [lastFeedback, setLastFeedback] = useState<MoveFeedback>(null);
  /** The solving move's celebration is on screen (effects only). */
  const [celebrating, setCelebrating] = useState(false);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);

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

  /** A line to play, from its first position. The board to play it on is mounted with it (a new key). */
  const begin = useCallback(
    (line: PuzzleState, { theme = null }: { theme?: string | null } = {}) => {
      effectsRef.current = createPuzzleEffects(events, { theme });
      setEngine(line);
    },
    [events, setEngine],
  );

  /** No line: whatever was under way stops, nothing of it is left on the screen. */
  const clear = useCallback(() => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
    fx((puzzleEffects) => puzzleEffects.reset());
    setCelebrating(false);
    setEngine(null);
    setMarks([]);
    setBusy(false);
    setLastFeedback(null);
  }, [fx, setEngine]);

  // The setup move, once the line's board is mounted: the first line's, and the one that starts over. An
  // effect, not the board's onLayout: a board that comes back in the same place, at the same size, has no
  // new layout to report, and the puzzle that started over never got its setup move.
  useEffect(() => {
    if (!engine || engine.phase !== "setup") return;
    const { fen, setupMove } = engine;
    setBusy(true);
    later(SETUP_DELAY_MS, () => {
      void (async () => {
        if (setupMove) {
          fx((puzzleEffects) => puzzleEffects.opponentMove(fen, setupMove));
          await boardRef.current?.playMove(setupMove);
          if (!quietSetup) feedback.opponentMoved(moveSound(fen, setupMove));
        }
        setEngine(applySetup(engine));
        setBusy(false);
      })();
    });
  }, [engine]);

  const onMove = useCallback(
    (move: BoardMove) => {
      const state = engineRef.current;
      if (!state) return;
      const outcome = playMove(state, move.uci);
      if (outcome.kind !== "illegal") handlersRef.current.onPlayed?.(outcome.kind === "wrong", move.uci);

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
          later(RESULT_DELAY_MS, () => handlersRef.current.onSolved(outcome.state));
          return;
        }
      }
    },
    [feedback, fx, later, onLanding, setEngine],
  );

  const hint = useCallback(() => {
    const state = engineRef.current;
    const next = state ? requestHint(state) : null;
    if (!next) return;
    setEngine(next.state);
    setMarks(hintMarks(next.state));
    feedback.hint();
    handlersRef.current.onHint?.(next.state.hintCount);
  }, [feedback, setEngine]);

  /** Ends the celebration now. */
  const skipCelebration = useCallback(() => {
    if (!celebrating) return;
    setCelebrating(false);
    fx((puzzleEffects) => puzzleEffects.reset());
  }, [celebrating, fx]);

  return {
    begin,
    clear,
    engine,
    engineRef,
    boardRef,
    /** Board events for the effects (published only while they are on). */
    events,
    marks,
    /** The player may move. */
    interactive: !busy && engine?.phase === "player",
    canHint: !busy && engine !== null && requestHint(engine) !== null,
    lastFeedback,
    celebrating,
    movesFound: engine?.correctMoveCount ?? 0,
    movesTotal: engine ? playerMoveCount(engine) : 0,
    onMove,
    hint,
    skipCelebration,
  };
}
