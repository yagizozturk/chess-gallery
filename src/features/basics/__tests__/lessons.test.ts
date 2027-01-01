import { describe, expect, it } from "@jest/globals";
import { Chess, type Square } from "chess.js";

import { BASICS_TILES } from "@/features/basics/grid";
import { bubbleText, helpMove, judge, lessonFen, type LessonState, playerMoves, startLesson, type Verdict } from "@/features/basics/lesson-game";
import { attackers, legalMoves, readPosition } from "@/features/basics/lesson-rules";
import { findLesson, type Lesson, LESSON_PIECES, LESSONS } from "@/features/basics/lessons";
import type { Uci } from "@/features/puzzle/engine/uci";

// Plays all 24 lessons (specs/038-learn-the-basics): the written solution, every other way the rules
// allow, and every wrong move, in every position a player can reach.

const SQUARES = [..."abcdefgh"].flatMap((file) => [..."12345678"].map((rank) => `${file}${rank}` as Square));
/** What fits the bubble on three lines. */
const MAX_BUBBLE = 75;

const each = LESSONS.map((lesson) => [lesson.id, lesson] as const);

type Right = Extract<Verdict, { kind: "right" }>;
function play(lesson: Lesson, state: LessonState, move: Uci): Right {
  const verdict = judge(lesson, state, move);
  if (verdict.kind === "wrong") throw new Error(`${lesson.id}: ${move} is wrong (${verdict.mistake})`);
  return verdict;
}

/**
 * Every position a player can get to, the nearest first. The knight may also take the pawns it jumps over,
 * which makes tens of thousands: of those far from the start, every 97th.
 */
const known = new Map<string, LessonState[]>();
function everyState(lesson: Lesson): LessonState[] {
  const before = known.get(lesson.id);
  if (before) return before;
  const states = [startLesson(lesson)];
  const seen = new Set<string>();
  for (const state of states) {
    for (const move of playerMoves(state)) {
      const verdict = judge(lesson, state, move);
      if (verdict.kind === "wrong" || verdict.state.done) continue;
      const key = `${lessonFen(verdict.state)} ${verdict.state.stars.join()} ${verdict.state.replied}`;
      if (!seen.has(key)) {
        seen.add(key);
        states.push(verdict.state);
      }
    }
  }
  const some = states.filter((_, index) => index < 450 || index % 97 === 0);
  known.set(lesson.id, some);
  return some;
}

describe("the list", () => {
  it("has 24 lessons: four for each piece, in order, the fourth a game", () => {
    expect(LESSONS.map((lesson) => lesson.id)).toEqual(LESSON_PIECES.flatMap((piece) => [1, 2, 3, 4].map((n) => `${piece}-${n}`)));
    expect(LESSONS.map((lesson) => lesson.piece)).toEqual(LESSON_PIECES.flatMap((piece) => [piece, piece, piece, piece]));
    LESSONS.forEach((lesson, index) => {
      expect(lesson.kind === "game").toBe(index % 4 === 3);
      expect(lesson.kind === "show").toBe(index % 4 === 0);
    });
    expect(findLesson("knight-2")).toEqual({ lesson: LESSONS[13], index: 13 });
    expect(findLesson("knight-9")).toBeNull();
    expect(findLesson(undefined)).toBeNull();
  });

  it("opens every tile once, those with the painting's title and signature last", () => {
    expect(LESSONS.map((lesson) => lesson.tile).sort((a, b) => a - b)).toEqual(Array.from({ length: BASICS_TILES }, (_, tile) => tile));
    expect(LESSONS.slice(-2).map((lesson) => lesson.tile)).toEqual([6, 0]);
  });

  it("says one short sentence, and every other line fits the bubble too", () => {
    for (const { bubble, then = [], wrong } of LESSONS) {
      expect(bubble).toMatch(/^[A-Z][^.!?]*[.!?]$/);
      for (const text of [bubble, ...then, ...Object.values(wrong)]) expect(text.length).toBeLessThanOrEqual(MAX_BUBBLE);
    }
  });
});

describe.each(each)("%s", (_id, lesson) => {
  it("is won by its solution: every move allowed, done with the last one and not before", () => {
    expect(lesson.solution.length >= (lesson.kind === "game" ? 2 : 1)).toBe(true);
    expect(lesson.solution.length).toBeLessThanOrEqual(lesson.kind === "game" ? 3 : 1);
    let state = startLesson(lesson);
    lesson.solution.forEach((move, index) => {
      expect(playerMoves(state)).toContain(move);
      expect(helpMove(lesson, state)).toBe(move);
      state = play(lesson, state, move).state;
      expect(state.done).toBe(index === lesson.solution.length - 1);
    });
    expect(helpMove(lesson, state)).toBeNull();
  });

  it("starts as it says: its own piece, the arrow on the solution, the lit squares", () => {
    const position = readPosition(lesson.position);
    const own = [...position].filter(([, piece]) => piece.color === "w").map(([, piece]) => piece.type);
    expect(own).toContain({ rook: "r", bishop: "b", queen: "q", knight: "n", pawn: "p", king: "k" }[lesson.piece]);
    expect(new Set(lesson.highlight).size).toBe(lesson.highlight.length);
    if (lesson.arrow) expect(lesson.arrow).toBe(lesson.solution[0]);
    expect(lesson.arrow !== null).toBe(lesson.kind === "show" || lesson.kind === "mate");

    const from = lesson.solution[0]!.slice(0, 2) as Square;
    const target = lesson.solution.at(-1)!.slice(2, 4) as Square;
    if (lesson.kind === "show") expect([...lesson.highlight].sort()).toEqual(legalMoves(position, from).sort());
    else if (lesson.highlight.length > 0) expect(lesson.highlight).toEqual([target]);
    // The red squares: where the king would be attacked.
    const around = SQUARES.filter((square) => Math.abs(square.charCodeAt(0) - from.charCodeAt(0)) <= 1 && Math.abs(Number(square[1]) - Number(from[1])) <= 1 && square !== from);
    if (lesson.danger) expect([...lesson.danger].sort()).toEqual(around.filter((square) => attackers(position, square, "b").length > 0).sort());
  });

  it("can be finished from everywhere, and the help arrow shows a shortest way", () => {
    const states = everyState(lesson);
    // Each step looks through the whole lesson: eighty positions, near and far.
    const every = Math.ceil(states.length / 80);
    for (const start of states.filter((_, index) => index % every === 0)) {
      let state = start;
      let moves = 0;
      while (!state.done) {
        const move = helpMove(lesson, state);
        expect(move).not.toBeNull();
        state = play(lesson, state, move!).state;
        expect(++moves).toBeLessThanOrEqual(6);
      }
    }
  });

  it("never calls a move wrong that does what it asks, and always says why one is", () => {
    for (const state of everyState(lesson)) {
      const allowed = new Set(playerMoves(state));
      for (const [from, piece] of state.position) {
        if (piece.color !== "w") continue;
        for (const to of SQUARES) {
          // A piece dropped on its own side's square just goes back (the board does not ask).
          if (to === from || state.position.get(to)?.color === "w") continue;
          const verdict = judge(lesson, state, from + to);
          if (!allowed.has(from + to)) {
            expect(verdict.kind).toBe("wrong");
          } else if (verdict.kind === "wrong") {
            // Allowed by the rules, so only the goal can be missed, and only by one of the single exercises.
            expect(verdict.mistake).toBe("goal");
            const { goal } = lesson;
            if (goal.type === "reach") expect(to).not.toBe(goal.square);
            else if (goal.type === "capture") expect(state.position.has(to)).toBe(false);
            else {
              expect(goal.type === "mate" || (goal.type === "escape-mate" && state.replied)).toBe(true);
              const chess = new Chess(lessonFen(state));
              chess.move({ from, to });
              expect(chess.isCheckmate()).toBe(false);
            }
          }
          if (verdict.kind === "wrong") {
            expect(verdict.text.length).toBeGreaterThan(10);
            expect(verdict.text.length).toBeLessThanOrEqual(MAX_BUBBLE);
            expect(verdict.text).not.toBe(lesson.bubble);
            expect(verdict.check !== null).toBe(verdict.mistake === "check" || verdict.mistake === "danger");
          }
        }
      }
    }
  });
});

describe("checkmates", () => {
  const mates = LESSONS.filter((lesson) => lesson.goal.type === "mate" || lesson.goal.type === "escape-mate");

  it("are real ones, by chess.js too, whichever way the player gets there", () => {
    expect(mates.map((lesson) => lesson.id)).toEqual(["king-3", "king-4"]);
    for (const lesson of mates) {
      let found = 0;
      for (const state of everyState(lesson)) {
        // Every position on the way is a legal one.
        const chess = new Chess(lessonFen(state));
        for (const move of playerMoves(state)) {
          const verdict = judge(lesson, state, move);
          if (verdict.kind === "wrong" || !verdict.state.done) continue;
          const after = new Chess(chess.fen());
          after.move({ from: move.slice(0, 2), to: move.slice(2, 4) });
          expect(after.isCheckmate()).toBe(true);
          expect(verdict.check?.mate).toBe(true);
          found++;
        }
      }
      expect(found).toBeGreaterThan(0);
    }
  });

  it("the king's game: both escapes are right, black's one answer is allowed, then mate", () => {
    const { lesson } = findLesson("king-4")!;
    const start = startLesson(lesson);
    expect(new Chess(lessonFen(start)).inCheck()).toBe(true);
    const escapes = playerMoves(start);
    expect(escapes.sort()).toEqual(["h1g1", "h1g2"]);
    for (const escape of escapes) {
      const chess = new Chess(lessonFen(start));
      chess.move({ from: escape.slice(0, 2), to: escape.slice(2, 4) });
      const verdict = play(lesson, start, escape);
      expect(verdict.reply).toBe("b7b6");
      expect(chess.moves({ verbose: true }).map((move) => move.from + move.to)).toContain("b7b6");
      chess.move({ from: "b7", to: "b6" });
      expect(lessonFen(verdict.state).split(" ")[0]).toBe(chess.fen().split(" ")[0]);
      expect(bubbleText(lesson, verdict.state)).toBe("You're safe! Now find the checkmate.");
      expect(play(lesson, verdict.state, "a1a8").state.done).toBe(true);
    }
  });
});

describe("games", () => {
  it("leave black's pieces where they are, the king's one answer aside", () => {
    for (const lesson of LESSONS.filter(({ kind }) => kind === "game")) {
      const black = (state: LessonState) => [...state.position].filter(([, piece]) => piece.color === "b").map(([square]) => square);
      for (const state of everyState(lesson)) {
        for (const move of playerMoves(state)) {
          const verdict = judge(lesson, state, move);
          if (verdict.kind === "wrong" || verdict.reply) continue;
          expect(black(verdict.state)).toEqual(black(state).filter((square) => square !== move.slice(2, 4)));
        }
      }
    }
  });

  it("collect the stars in any order, and a move past them is not wrong", () => {
    const { lesson } = findLesson("rook-4")!;
    const aside = play(lesson, startLesson(lesson), "a1f1");
    expect(aside.helped).toBe(false);
    expect(aside.state.done).toBe(false);
    expect(bubbleText(lesson, aside.state)).toBe(lesson.bubble);
    const first = play(lesson, aside.state, "f1f2");
    expect([first.star, first.helped]).toEqual([true, true]);
    expect(bubbleText(lesson, first.state)).toBe("Two stars left!");
    const second = play(lesson, first.state, "f2f6");
    expect(bubbleText(lesson, second.state)).toBe("One star left!");
    expect(play(lesson, second.state, "f6a6").state.done).toBe(true);
  });

  it("take the queen's three pieces in any order", () => {
    const { lesson } = findLesson("queen-4")!;
    for (const order of [["b6", "f6", "f2"], ["b6", "f2", "f6"], ["f6", "b6", "f2"], ["f6", "f2", "b6"], ["f2", "b6", "f6"], ["f2", "f6", "b6"]]) {
      let state = startLesson(lesson);
      let from = "b2";
      for (const to of order) {
        const verdict = play(lesson, state, from + to);
        expect(verdict.captured).not.toBeNull();
        state = verdict.state;
        from = to;
      }
      expect(state.done).toBe(true);
    }
  });

  it("keep the bishop on its color and send the knight over the pawns", () => {
    const dark = (square: string) => (square.charCodeAt(0) - 96 + Number(square[1])) % 2 === 0;
    const bishop = findLesson("bishop-4")!.lesson;
    for (const state of everyState(bishop)) for (const move of playerMoves(state)) expect(dark(move.slice(2, 4))).toBe(true);
    const knight = findLesson("knight-4")!.lesson;
    // Another piece could not get through: a queen in its place reaches no star.
    const asQueen = readPosition(knight.position.replace("N", "Q"));
    const { goal } = knight;
    if (goal.type !== "stars") throw new Error("knight-4 collects stars");
    for (const star of goal.squares) expect(legalMoves(asQueen, "b3")).not.toContain(star);
  });

  it("turn the pawn into a queen on the last row", () => {
    for (const id of ["pawn-3", "pawn-4"]) {
      const { lesson } = findLesson(id)!;
      let state = startLesson(lesson);
      for (const move of lesson.solution) {
        const verdict = play(lesson, state, move);
        expect(verdict.promoted).toBe(verdict.state.done);
        state = verdict.state;
      }
      expect([...state.position].filter(([, piece]) => piece.color === "w")).toEqual([[lesson.solution.at(-1)!.slice(2, 4), { type: "q", color: "w" }]]);
    }
  });
});
