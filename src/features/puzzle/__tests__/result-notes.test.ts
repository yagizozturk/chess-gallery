import { describe, expect, it } from "@jest/globals";

import { aboveLevelBy, coinsNote, formatSolveTime, solveAccuracy } from "@/features/puzzle/result-notes";

const coins = (total: number, extra: Partial<{ final_bonus: number; full_collection: number; achievements: number }> = {}) => ({
  total,
  puzzle: total,
  final_bonus: 0,
  full_collection: 0,
  achievements: 0,
  breakdown: null,
  ...extra,
});

describe("coinsNote", () => {
  it("says 'already earned' on a replay", () => {
    expect(coinsNote({ coins: coins(0), chapter_completed: false })).toBe("noCoins");
  });

  it("says nothing on a first solve that earned no brushes", () => {
    expect(coinsNote({ coins: coins(0), chapter_completed: true })).toBeNull();
  });

  it("says nothing for the puzzle's brushes alone", () => {
    expect(coinsNote({ coins: coins(12), chapter_completed: true })).toBeNull();
  });

  it("names the bonuses", () => {
    expect(coinsNote({ coins: coins(40, { final_bonus: 30 }), chapter_completed: true })).toBe("coinsFinal");
    expect(coinsNote({ coins: coins(40, { full_collection: 30 }), chapter_completed: true })).toBe("coinsCollection");
    expect(coinsNote({ coins: coins(70, { final_bonus: 30, achievements: 30 }), chapter_completed: true })).toBe("coinsBoth");
  });
});

describe("aboveLevelBy", () => {
  const result = { rated: true, clean: true, rating_before: 1400 };

  it("gives the points from 100 above the player's rating", () => {
    expect(aboveLevelBy(result, 1500)).toBe(100);
    expect(aboveLevelBy(result, 1580.4)).toBe(180);
    expect(aboveLevelBy(result, 1499)).toBeNull();
  });

  it("says nothing on a replay, a solve with help, or without a rating", () => {
    expect(aboveLevelBy({ ...result, rated: false }, 1700)).toBeNull();
    expect(aboveLevelBy({ ...result, clean: false }, 1700)).toBeNull();
    expect(aboveLevelBy({ ...result, rating_before: null }, 1700)).toBeNull();
    expect(aboveLevelBy(result, null)).toBeNull();
  });
});

describe("solveAccuracy", () => {
  it("is 100 for a clean solve", () => {
    expect(solveAccuracy({ correctMoveCount: 3, wrongMoveCount: 0, hintCount: 0 })).toBe(100);
  });

  it("takes off for wrong moves and hints per player move, as the brushes do", () => {
    expect(solveAccuracy({ correctMoveCount: 2, wrongMoveCount: 1, hintCount: 0 })).toBe(65);
    expect(solveAccuracy({ correctMoveCount: 4, wrongMoveCount: 0, hintCount: 1 })).toBe(88);
    expect(solveAccuracy({ correctMoveCount: 1, wrongMoveCount: 5, hintCount: 2 })).toBe(0);
  });
});

describe("formatSolveTime", () => {
  it("gives seconds under a minute, then minutes and seconds", () => {
    expect(formatSolveTime(24.4)).toEqual({ seconds: 24 });
    expect(formatSolveTime(59.6)).toEqual({ minutes: 1, seconds: 0 });
    expect(formatSolveTime(125)).toEqual({ minutes: 2, seconds: 5 });
  });
});
