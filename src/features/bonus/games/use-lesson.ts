import { type RefObject, useEffect, useMemo, useState } from "react";

import type { OpeningStart } from "@/api/types";
import { firstStep, isShownMove, type LessonStep, nextStep, showAgain } from "@/features/bonus/games/lesson";
import { addMoves, shownAt, startTimeline } from "@/features/bonus/games/timeline";
import { useBoardScript, wait } from "@/features/bonus/games/use-board-script";
import type { BoardMark, BoardMove, GalleryBoardHandle } from "@/features/puzzle/board/gallery-board";
import { moveSound } from "@/features/puzzle/board/move-sound";
import { SLIDE_MS } from "@/features/puzzle/board/slide";
import { useBoardFeedback } from "@/features/puzzle/board/use-board-feedback";
import { parseUci } from "@/features/puzzle/engine/uci";
import { REPLY_DELAY_MS, WRONG_MOVE_MS } from "@/features/puzzle/use-line-player";

/** The position is seen this long before the Master's move… */
const BEFORE_SHOW_MS = 500;
/** …and the move this long before it is taken back. */
const SHOW_MS = 1800;

/** An opening's lesson on the board (specs/036-bonus-games): the order of its steps is in lesson.ts. */
export function useLesson({ start_fen, moves, first_ply }: OpeningStart, boardRef: RefObject<GalleryBoardHandle | null>) {
  const script = useBoardScript();
  const feedback = useBoardFeedback();
  const line = useMemo(() => addMoves(startTimeline(start_fen), moves), [start_fen, moves]);
  const [step, setStep] = useState<LessonStep>(() => firstStep(first_ply));
  /** Something is moving: neither the board nor the buttons take a touch. */
  const [busy, setBusy] = useState(true);
  const [marks, setMarks] = useState<BoardMark[]>([]);
  const [missed, setMissed] = useState(0);
  /** The last move played was not the one shown. */
  const [astray, setAstray] = useState(false);
  const next = () => setStep((current) => nextStep(current, moves.length));

  /** Back to the position before the step's move, which slides home. */
  const takeBack = (move: { from: BoardMove["from"]; to: BoardMove["to"] }) => {
    const { fen, lastMove } = shownAt(line, step.ply);
    boardRef.current?.reset(fen, { lastMove, slideBack: { from: move.from, to: move.to } });
  };

  // What plays by itself at the start of a step.
  useEffect(() => {
    setAstray(false);
    const move = moves[step.ply];
    if (!move || step.phase === "repeat") return;
    setBusy(true);
    script.start(async (then) => {
      await then(wait(step.phase === "show" ? BEFORE_SHOW_MS : REPLY_DELAY_MS));
      await then(boardRef.current!.playMove(move));
      feedback.opponentMoved(moveSound(line.fens[step.ply]!, move));
      if (step.phase === "show") {
        await then(wait(SHOW_MS));
        takeBack(parseUci(move));
        await then(wait(SLIDE_MS));
        next();
      }
      setBusy(false);
    });
  }, [step]);

  const onMove = (move: BoardMove) => {
    setBusy(true);
    const right = isShownMove(step, moves, move.uci);
    script.start(async (then) => {
      await then(wait(move.slideMs));
      if (right) feedback.correct(moveSound(move.fenBefore, move.uci));
      else feedback.wrong();
      setMarks(right ? [{ square: move.to, tone: "correct" }] : [move.from, move.to].map((square) => ({ square, tone: "wrong" })));
      await then(wait(WRONG_MOVE_MS));
      setMarks([]);
      if (right) next();
      else {
        setMissed((count) => count + 1);
        setAstray(true);
        takeBack(move);
        setBusy(false);
      }
    });
  };

  return {
    step,
    busy,
    marks,
    /** Wrong moves so far: they cost nothing here. */
    missed,
    astray,
    onMove,
    /** The Master shows the move again. */
    hint: () => {
      feedback.hint();
      setStep(showAgain);
    },
    /** After the other side's answer: on to the next move. */
    next,
  };
}
