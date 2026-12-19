import { describe, expect, it } from "@jest/globals";

import {
  type MasterWatch,
  moodOf,
  NO_WATCH,
  reactionsBetween,
  SURPRISED_MS,
  talkMs,
  wentWrong,
} from "@/features/puzzle/mentor/master-cues";

const watch = (change: Partial<MasterWatch>): MasterWatch => ({ ...NO_WATCH, waiting: true, ...change });

describe("the Master's cues", () => {
  it("is happy after a right move that does not solve the puzzle", () => {
    expect(reactionsBetween(watch({}), watch({ correct: 1 }))).toEqual([{ reaction: "happy", at: 0 }]);
  });

  it("celebrates the solve, once", () => {
    const solved = watch({ correct: 2, solved: true });
    expect(reactionsBetween(watch({ correct: 1 }), solved)).toEqual([{ reaction: "celebrate", at: 0 }]);
    expect(reactionsBetween(solved, solved)).toEqual([]);
  });

  it("is surprised by a checkmate, then celebrates", () => {
    expect(reactionsBetween(watch({}), watch({ correct: 1, solved: true, mate: true }))).toEqual([
      { reaction: "surprised", at: 0 },
      { reaction: "celebrate", at: SURPRISED_MS },
    ]);
  });

  it("points at a hint", () => {
    expect(reactionsBetween(watch({ hints: 1 }), watch({ hints: 2 }))).toEqual([{ reaction: "hint", at: 0 }]);
  });

  it("does not react to a wrong move, it makes him sad", () => {
    expect(reactionsBetween(watch({}), watch({ wrong: 1 }))).toEqual([]);
    expect(wentWrong(watch({}), watch({ wrong: 1 }))).toBe(true);
    expect(wentWrong(watch({ wrong: 1 }), watch({ wrong: 1, correct: 1 }))).toBe(false);
  });

  it("does nothing when the attempt starts over and its counters go back to 0", () => {
    const before = watch({ correct: 1, wrong: 2, hints: 1 });
    expect(reactionsBetween(before, NO_WATCH)).toEqual([]);
    expect(wentWrong(before, NO_WATCH)).toBe(false);
  });

  it("talks longer for a longer line, within bounds", () => {
    expect(talkMs("PIN!")).toBe(800);
    expect(talkMs("White to play")).toBeGreaterThan(talkMs("Correct!"));
    expect(talkMs("x".repeat(200))).toBe(1800);
  });

  it("puts sad before talking, and talking before thinking", () => {
    expect(moodOf({ sad: true, talking: true, thinking: true })).toBe("sad");
    expect(moodOf({ sad: false, talking: true, thinking: true })).toBe("talk");
    expect(moodOf({ sad: false, talking: false, thinking: true })).toBe("think");
    expect(moodOf({ sad: false, talking: false, thinking: false })).toBe("idle");
  });
});
