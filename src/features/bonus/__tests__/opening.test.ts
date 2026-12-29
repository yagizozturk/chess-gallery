import { describe, expect, it } from "@jest/globals";

import openings from "../../../../assets/bonus/openings.json";
import { firstStep, isShownMove, type LessonStep, nextStep, showAgain } from "@/features/bonus/games/lesson";
import { EMPTY_LOG, isHalf, logHint, logMove } from "@/features/bonus/games/test-log";
import { COMMENT_MAX, type OpeningEntry, readOpening, unapprovedFor } from "@/features/bonus/opening";

const moves = (...list: string[]) => list.map((move) => ({ move, comment: "Why." }));

describe("readOpening", () => {
  it("gives the moves in UCI, with a comment for each", () => {
    expect(readOpening({ side: "white", moves: moves("e4", "e5", "Nf3") })).toEqual({
      moves: ["e2e4", "e7e5", "g1f3"],
      firstPly: 0,
      comments: ["Why.", "Why.", "Why."],
    });
    expect(readOpening({ side: "black", moves: moves("e4", "c5") }).firstPly).toBe(1);
  });

  it("refuses a move that cannot be played, a missing comment and one that is too long", () => {
    expect(() => readOpening({ side: "white", moves: moves("e4", "e5", "Nf4") })).toThrow("2. Nf4 cannot be played");
    expect(() => readOpening({ side: "white", moves: [{ move: "e4", comment: " " }] })).toThrow("1. e4 has no comment");
    expect(() => readOpening({ side: "white", moves: [{ move: "e4", comment: "a".repeat(COMMENT_MAX + 1) }] })).toThrow("at most 90 fit");
  });

  it("refuses an opening that ends on the other side's move", () => {
    expect(() => readOpening({ side: "white", moves: moves("e4", "e5") })).toThrow("the last move must be the player's");
    expect(() => readOpening({ side: "black", moves: moves("e4") })).toThrow("the last move must be the player's");
  });
});

describe("assets/bonus/openings.json", () => {
  it.each((openings as OpeningEntry[]).map((opening) => [opening.key, opening] as const))("%s can be played", (_, opening) => {
    expect(readOpening(opening).moves).toHaveLength(opening.moves.length);
  });
});

describe("unapprovedFor", () => {
  const entries = [
    { key: "a", approved: true },
    { key: "b", approved: false },
  ] as OpeningEntry[];

  it("holds an unapproved opening back from the cloud only", () => {
    expect(unapprovedFor("remote", entries)).toEqual(["b"]);
    expect(unapprovedFor("local", entries)).toEqual([]);
  });
});

describe("the lesson", () => {
  const phases = (firstPly: number, count: number) => {
    const steps: string[] = [];
    let step: LessonStep = firstStep(firstPly);
    while (step.phase !== "done") {
      steps.push(`${step.phase} ${step.ply}`);
      step = nextStep(step, count);
    }
    return steps;
  };

  it("shows each of the player's moves, has it repeated, then plays the answer", () => {
    expect(phases(0, 3)).toEqual(["show 0", "repeat 0", "answer 1", "show 2", "repeat 2"]);
  });

  it("starts with the other side's move when the player is black", () => {
    expect(phases(1, 4)).toEqual(["answer 0", "show 1", "repeat 1", "answer 2", "show 3", "repeat 3"]);
  });

  it("takes only the move that was shown, on the player's turn", () => {
    const list = ["e2e4", "e7e5", "g1f3"];
    expect(isShownMove({ phase: "repeat", ply: 2 }, list, "g1f3")).toBe(true);
    expect(isShownMove({ phase: "repeat", ply: 2 }, list, "b1c3")).toBe(false);
    expect(isShownMove({ phase: "show", ply: 2 }, list, "g1f3")).toBe(false);
  });

  it("shows the move again on a hint, as often as asked", () => {
    const shown = showAgain({ phase: "repeat", ply: 2 });
    expect(shown).toEqual({ phase: "show", ply: 2 });
    expect(showAgain(nextStep(shown, 3))).toEqual(shown);
    expect(showAgain({ phase: "answer", ply: 1 })).toEqual({ phase: "answer", ply: 1 });
  });
});

describe("the test's log", () => {
  it("keeps every move tried, and which of the player's moves had a hint", () => {
    let log = logMove(EMPTY_LOG, "e2e4", true);
    log = logMove(log, "d2d4", false);
    expect(isHalf(log)).toBe(true);
    log = logMove(log, "g1f3", true);
    expect(isHalf(log)).toBe(false);
    log = logHint(logHint(log));
    expect(isHalf(log)).toBe(true);
    log = logMove(log, "f1c4", true);
    expect(log).toEqual({ moves: ["e2e4", "d2d4", "g1f3", "f1c4"], hinted: [3], found: 3, missed: false });
  });
});
