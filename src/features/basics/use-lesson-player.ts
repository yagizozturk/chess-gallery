import type { Square } from "chess.js";
import { type RefObject, useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";

import { bubbleText, helpMove, judge, lessonFen, type LessonState, playerCheck, startLesson, type Verdict } from "@/features/basics/lesson-game";
import type { Lesson } from "@/features/basics/lessons";
import { PIECE_VALUES } from "@/features/puzzle/board/effects/analysis";
import { type BoardEvent, createBoardEvents } from "@/features/puzzle/board/effects/events";
import { useTimers } from "@/features/puzzle/board/effects/layout";
import type { BoardMark, BoardMove, GalleryBoardHandle } from "@/features/puzzle/board/gallery-board";
import type { MoveSound } from "@/features/puzzle/board/move-sound";
import { SLIDE_MS } from "@/features/puzzle/board/slide";
import { useBoardFeedback } from "@/features/puzzle/board/use-board-feedback";
import { parseUci, type Uci } from "@/features/puzzle/engine/uci";
import type { MasterWatch } from "@/features/puzzle/mentor/master-cues";
import type { MentorStatus } from "@/features/puzzle/mentor/mentor";

// =================================================================================================
// A lesson being played (specs/038-learn-the-basics): lesson-game.ts judges each move, this hook shows what
// it says, in time with the board. A wrong move stays long enough to be seen, then the piece slides back
// and the bubble says why; after the second one an arrow shows the way. Tries are free: nothing here
// touches the brushes, the rating or a streak, and nothing talks to the server.
// =================================================================================================

/** A wrong move stays on the board this long, and longer when a beam shows who attacks the king there. */
const WRONG_MS = 450;
const WRONG_CHECK_MS = 950;
/** Black's one answer (the king's game), after the player's move has landed. */
const REPLY_WAIT_MS = 550;
/** A pawn on the last row: the light needs this long to cover it, then it is a queen. */
export const PROMOTE_MS = 480;
/** The same without the effects. */
const PROMOTE_STILL_MS = 260;
/** From the last move's landing (or the new queen) to the lesson's end. */
const DONE_MS = 750;
/** The Master says "CHECKMATE!" first. */
const MATE_DONE_MS = 1400;
/** A check the lesson starts with is shown this long after the board is there. */
const FIRST_CHECK_MS = 450;
/** Mistakes, or moves of a game that lead nowhere, until the arrow shows the way. */
const MISSES_UNTIL_HELP = 2;

export type LessonArrow = {
  uci: Uci;
  /** Another number: the arrow is drawn again. */
  id: number;
};

export type LessonMove = { uci: Uci; travelMs: number };

type Play = {
  state: LessonState;
  phase: "turn" | "busy" | "done";
  said: MentorStatus;
  /** Wrong moves in this lesson. */
  wrong: number;
  /** Parts of the goal done, for the Master. */
  right: number;
  /** Wrong moves, and a game's moves to nowhere, since something last went right. */
  misses: number;
  /** Times the arrow came to help. */
  helps: number;
  arrow: LessonArrow | null;
  marks: BoardMark[];
  /** Right moves so far: the bishop's paint, the knight's L. */
  moves: readonly LessonMove[];
  promotion: Square | null;
  mate: boolean;
};

export type LessonResult = { wrong: number; durationMs: number };

const sentence = (text: string, tone: MentorStatus["tone"] = "plain"): MentorStatus => ({ text, tone, long: true });

function begin(lesson: Lesson): Play {
  return {
    state: startLesson(lesson),
    phase: "turn",
    said: sentence(lesson.bubble),
    wrong: 0,
    right: 0,
    misses: 0,
    helps: 0,
    arrow: lesson.arrow ? { uci: lesson.arrow, id: 0 } : null,
    marks: [],
    moves: [],
    promotion: null,
    mate: false,
  };
}

/** What a right move shows on the board: the effects every move has (specs/019-board-effects). */
function eventsOf(move: BoardMove, verdict: Extract<Verdict, { kind: "right" }>, lesson: Lesson, before: LessonState): BoardEvent[] {
  const at = move.slideMs;
  const { type, color } = before.position.get(move.from)!;
  const moment: BoardEvent[] = [{ type: "move", mover: "player", from: move.from, to: move.to, piece: type, color, travelMs: at, at }];
  if (verdict.captured) {
    const { type: piece, color: taken } = verdict.captured;
    moment.push({ type: "capture", mover: "player", square: move.to, piece, color: taken, value: PIECE_VALUES[piece], big: false, at });
  }
  if (verdict.check) moment.push({ type: "check", ...verdict.check, at });
  moment.push({ type: "correct", square: move.to, combo: 1, critical: false, at });
  if (verdict.check?.mate && lesson.piece === "king") moment.push({ type: "theme", label: "mate", at });
  return moment;
}

export function useLessonPlayer(
  lesson: Lesson,
  {
    boardRef,
    effects,
    there,
    onDone,
  }: {
    boardRef: RefObject<GalleryBoardHandle | null>;
    /** The board effects are on. */
    effects: boolean;
    /** The board stands still on the screen. */
    there: boolean;
    /** The goal is reached and everything about it was shown. */
    onDone: (result: LessonResult) => void;
  },
) {
  const { t } = useTranslation();
  const events = useMemo(createBoardEvents, []);
  const feedback = useBoardFeedback({ moveHaptics: !effects });
  const timers = useTimers();
  const startedAt = useRef(Date.now());
  const [play, setPlay] = useState<Play>(() => begin(lesson));
  /** The same for the timers, which may run twice before a render. */
  const now = useRef(play);
  const update = (next: Partial<Play>) => {
    now.current = { ...now.current, ...next };
    setPlay(now.current);
  };

  // The lesson starts in check: who gives it.
  useEffect(() => {
    const check = there ? playerCheck(now.current.state) : null;
    if (check) timers.later(FIRST_CHECK_MS, () => events.emit([{ type: "check", ...check, at: 0 }]));
  }, [events, timers, there]);

  /** A move that did not help. From the second on the arrow shows the way from here. */
  const miss = (state: LessonState): Partial<Play> => {
    const { misses: before, arrow, helps } = now.current;
    const misses = before + 1;
    if (misses < MISSES_UNTIL_HELP) return { misses };
    const uci = helpMove(lesson, state);
    if (!uci || (arrow?.uci === uci && misses > MISSES_UNTIL_HELP)) return { misses };
    return { misses, arrow: { uci, id: (arrow?.id ?? 0) + 1 }, helps: helps + 1 };
  };

  const end = (waitMs: number) => {
    timers.later(waitMs, () => onDone({ wrong: now.current.wrong, durationMs: Date.now() - startedAt.current }));
  };

  const takeBack = (move: BoardMove, verdict: Extract<Verdict, { kind: "wrong" }>) => {
    const at = move.slideMs;
    update({ phase: "busy" });
    events.emit([
      { type: "wrong", square: move.to, at },
      ...(verdict.check ? [{ type: "check", ...verdict.check, at } satisfies BoardEvent] : []),
    ]);
    timers.later(at, () => {
      feedback.wrong();
      update({ marks: [{ square: move.to, tone: "wrong" }], said: sentence(verdict.text, "wrong"), wrong: now.current.wrong + 1 });
    });
    timers.later(at + (verdict.check && effects ? WRONG_CHECK_MS : WRONG_MS), () => {
      boardRef.current?.reset(move.fenBefore, { slideBack: { from: move.from, to: move.to } });
      update({ phase: "turn", marks: [], ...miss(now.current.state) });
    });
  };

  const goOn = (move: BoardMove, verdict: Extract<Verdict, { kind: "right" }>) => {
    const before = now.current.state;
    const { state, helped } = verdict;
    const at = move.slideMs;
    const mate = verdict.check?.mate === true;
    const sound: MoveSound = verdict.check ? "check" : verdict.captured ? "capture" : "move";
    update({ phase: "busy", moves: [...now.current.moves, { uci: move.uci, travelMs: at }], ...(helped ? { arrow: null, misses: 0 } : {}) });
    events.emit(eventsOf(move, verdict, lesson, before));
    timers.later(at, () => {
      if (mate) feedback.solved();
      else feedback.correct(sound);
      update({
        state,
        mate,
        marks: helped ? [{ square: move.to, tone: "correct" }] : [],
        said: state.done ? { text: t("basics.done"), tone: "correct" } : sentence(bubbleText(lesson, state)),
        right: now.current.right + (helped ? 1 : 0),
        ...(helped ? {} : miss(state)),
        ...(verdict.promoted ? { promotion: move.to } : {}),
        ...(state.done ? { phase: "done" } : verdict.reply ? {} : { phase: "turn" }),
      });
    });

    if (verdict.reply) {
      const reply = verdict.reply;
      timers.later(at + REPLY_WAIT_MS, () => {
        const { from, to } = parseUci(reply);
        const { type, color } = state.position.get(to)!;
        events.emit([{ type: "move", mover: "opponent", from, to, piece: type, color, travelMs: SLIDE_MS, at: SLIDE_MS }]);
        update({ marks: [] });
        void boardRef.current?.playMove(reply).then(() => {
          feedback.opponentMoved("move");
          update({ phase: "turn" });
        });
      });
    }
    if (!state.done) return;
    if (!verdict.promoted) {
      end(at + (mate && effects ? MATE_DONE_MS : DONE_MS));
      return;
    }
    const promoteAt = at + (effects ? PROMOTE_MS : PROMOTE_STILL_MS);
    timers.later(promoteAt, () => {
      feedback.solved();
      boardRef.current?.reset(lessonFen(state), { lastMove: { from: move.from, to: move.to } });
    });
    end(promoteAt + DONE_MS);
  };

  const onMove = (move: BoardMove) => {
    if (now.current.phase !== "turn") return;
    const verdict = judge(lesson, now.current.state, move.uci);
    if (verdict.kind === "wrong") takeBack(move, verdict);
    else goOn(move, verdict);
  };

  const turn = play.phase === "turn";
  const watch = useMemo<MasterWatch>(
    () => ({ correct: play.right, wrong: play.wrong, hints: play.helps, solved: play.phase === "done", mate: play.mate, waiting: turn }),
    [play.right, play.wrong, play.helps, play.phase, play.mate, turn],
  );

  return { ...play, interactive: turn, watch, events, onMove };
}

export type LessonPlayer = ReturnType<typeof useLessonPlayer>;
