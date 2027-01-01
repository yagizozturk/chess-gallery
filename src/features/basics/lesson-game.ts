import type { Square } from "chess.js";

import {
  afterMove,
  attackers,
  checkers,
  isMate,
  kingOf,
  legalMoves,
  type LessonPieceOnBoard,
  mistakeOf,
  type Position,
  promotes,
  readPosition,
  withPiece,
  writePosition,
} from "@/features/basics/lesson-rules";
import { type Lesson, type Mistake, PIECE_MISTAKES } from "@/features/basics/lessons";
import { parseUci, toUci, type Uci } from "@/features/puzzle/engine/uci";

// =================================================================================================
// One lesson being played (specs/038-learn-the-basics): what a move does to it, whether it was right,
// what to say about it, and the way from here to the goal (the help arrow). Pure: the screen and the
// tests share it. Only what the lesson asks for is judged: a move the rules allow is wrong only where
// the lesson is a single exercise (reach this square, capture, checkmate).
// =================================================================================================

export type LessonState = {
  position: Position;
  /** Stars still on the board. */
  stars: readonly Square[];
  /** Parts of the goal done so far: stars, captures, the escape. */
  parts: number;
  /** The king's game: out of check, black has answered. */
  replied: boolean;
  done: boolean;
};

export type Check = { king: Square; attackers: Square[]; mate: boolean };

export type Verdict =
  | {
      kind: "wrong";
      mistake: Mistake;
      text: string;
      /** The king was left or put under attack: who attacks it there. */
      check: Check | null;
    }
  | {
      kind: "right";
      state: LessonState;
      captured: LessonPieceOnBoard | null;
      star: boolean;
      promoted: boolean;
      /** The check this move gives. */
      check: Check | null;
      /** Black's fixed answer, already played in `state`. */
      reply: Uci | null;
      /** Part of the goal done: a star, a capture… false for a move that only goes somewhere. */
      helped: boolean;
    };

export function startLesson(lesson: Lesson): LessonState {
  return {
    position: readPosition(lesson.position),
    stars: lesson.goal.type === "stars" ? lesson.goal.squares : [],
    parts: 0,
    replied: false,
    done: false,
  };
}

/** The position as the board takes it. */
export function lessonFen(state: Pick<LessonState, "position">): string {
  return writePosition(state.position);
}

function checkOn(position: Position, color: "w" | "b"): Check | null {
  const by = checkers(position, color);
  return by.length > 0 ? { king: kingOf(position, color)!, attackers: by, mate: isMate(position, color) } : null;
}

/** The check the player is in, if any. */
export function playerCheck(state: LessonState): Check | null {
  return checkOn(state.position, "w");
}

/** What the Master says about a move that was taken back. */
function mistakeText(lesson: Lesson, piece: LessonPieceOnBoard, mistake: Mistake): string {
  const general = PIECE_MISTAKES[piece.type];
  return lesson.wrong[mistake] ?? general[mistake] ?? general.shape ?? lesson.bubble;
}

/** What he says while the player thinks: the lesson's sentence, or what is left to do. */
export function bubbleText(lesson: Lesson, state: LessonState): string {
  const then = lesson.then ?? [];
  return (state.parts > 0 && then.length > 0 ? then[Math.min(state.parts, then.length) - 1] : undefined) ?? lesson.bubble;
}

/** What moving a white piece does to the lesson. */
export function judge(lesson: Lesson, state: LessonState, uci: Uci): Verdict {
  const { from, to } = parseUci(uci);
  const { position } = state;
  const piece = position.get(from)!;
  const wrong = (mistake: Mistake): Verdict => {
    const king = kingOf(afterMove(position, from, to), "w");
    const attacked = mistake === "check" || mistake === "danger";
    return {
      kind: "wrong",
      mistake,
      text: mistakeText(lesson, piece, mistake),
      check: attacked && king ? { king, attackers: attackers(afterMove(position, from, to), king, "b"), mate: false } : null,
    };
  };

  const mistake = mistakeOf(position, from, to);
  if (mistake) return wrong(mistake);

  const { goal } = lesson;
  const captured = position.get(to) ?? null;
  const promoted = promotes(position, from, to);
  const star = state.stars.includes(to);
  let next = afterMove(position, from, to);
  if (promoted) next = withPiece(next, to, { type: "q", color: piece.color });
  const check = checkOn(next, "b");
  const stars = star ? state.stars.filter((square) => square !== to) : state.stars;
  const right = (done: boolean, helped: boolean, replied = state.replied): Verdict => {
    const reply = replied && !state.replied && goal.type === "escape-mate" ? goal.reply : null;
    const answered = reply ? afterMove(next, parseUci(reply).from, parseUci(reply).to) : next;
    return {
      kind: "right",
      state: { position: answered, stars, parts: state.parts + (helped ? 1 : 0), replied, done },
      captured,
      star,
      promoted,
      check,
      reply,
      helped,
    };
  };

  switch (goal.type) {
    case "any":
      return right(true, true);
    case "reach":
      return to === goal.square ? right(true, true) : wrong("goal");
    case "capture":
      return captured ? right(true, true) : wrong("goal");
    case "mate":
      return check?.mate ? right(true, true) : wrong("goal");
    case "promote":
      return right(promoted, true);
    case "stars":
      return right(stars.length === 0, star);
    case "captures":
      return right(![...next.values()].some(({ color }) => color === "b"), captured !== null);
    case "escape-mate":
      if (!state.replied) return right(false, true, true);
      return check?.mate ? right(true, true) : wrong("goal");
  }
}

/** Every move the rules allow the player now. */
export function playerMoves(state: LessonState): Uci[] {
  return [...state.position]
    .filter(([, piece]) => piece.color === "w")
    .flatMap(([from]) => legalMoves(state.position, from).map((to) => toUci({ from, to })));
}

const keyOf = (state: LessonState) => `${lessonFen(state)} ${state.stars.join()} ${state.replied}`;

/**
 * The next move on the shortest way to the goal: the help arrow after two mistakes. The lesson's own
 * solution while it is being followed, else worked out from where the pieces are. null once it is done.
 */
export function helpMove(lesson: Lesson, state: LessonState): Uci | null {
  if (state.done) return null;
  let own = startLesson(lesson);
  for (const move of lesson.solution) {
    if (keyOf(own) === keyOf(state)) return move;
    const verdict = judge(lesson, own, move);
    if (verdict.kind === "wrong") break;
    own = verdict.state;
  }

  const seen = new Set([keyOf(state)]);
  let line: { state: LessonState; first: Uci }[] = [];
  const open = (from: LessonState, first: Uci | null): Uci | null => {
    for (const move of playerMoves(from)) {
      const verdict = judge(lesson, from, move);
      if (verdict.kind === "wrong") continue;
      if (verdict.state.done) return first ?? move;
      const key = keyOf(verdict.state);
      if (seen.has(key)) continue;
      seen.add(key);
      line.push({ state: verdict.state, first: first ?? move });
    }
    return null;
  };
  const found = open(state, null);
  if (found) return found;
  while (line.length > 0) {
    const level = line;
    line = [];
    for (const entry of level) {
      const move = open(entry.state, entry.first);
      if (move) return move;
    }
  }
  return null;
}
