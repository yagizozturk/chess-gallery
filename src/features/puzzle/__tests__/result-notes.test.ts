import { describe, expect, it } from "@jest/globals";

import type { SaveAttemptResult } from "@/api/types";
import { formatNet, formatSolveTime, pieceProgress, quietSolve, resultView, solveAccuracy, solveMarks } from "@/features/puzzle/result-notes";

const result = (coins: Partial<SaveAttemptResult["coins"]>, extra: Partial<SaveAttemptResult> = {}) =>
  ({
    coins: { total: 0, puzzle: 0, lost: 0, final_bonus: 0, full_collection: 0, achievements: 0, breakdown: null, ...coins },
    revealed_tile_index: 3,
    ...extra,
  }) as SaveAttemptResult;

describe("resultView", () => {
  it("shows what a clean solve earned", () => {
    expect(resultView(result({ total: 14, puzzle: 14, outcome: "gain" }))).toEqual({ heading: "solved", net: 14, bonus: false, multiplier: 1 });
  });

  it("shows 0 after two hints", () => {
    expect(resultView(result({ outcome: "hints" }))).toMatchObject({ heading: "hinted", net: 0 });
  });

  it("shows the loss, and nothing when the total was on its threshold", () => {
    expect(resultView(result({ lost: 4, outcome: "loss" }))).toMatchObject({ heading: "hard", net: -4 });
    expect(resultView(result({ outcome: "loss" }))).toMatchObject({ heading: "hard", net: null });
  });

  it("gives one net number with a bonus, up or down", () => {
    expect(resultView(result({ total: 50, final_bonus: 50, lost: 4, outcome: "loss" }))).toMatchObject({ heading: "hard", net: 46, bonus: true });
    expect(resultView(result({ total: 60, puzzle: 10, final_bonus: 50, outcome: "gain" }))).toMatchObject({ net: 60, bonus: true });
  });

  it("says when a wheel's x2 doubled the puzzle, not when there was nothing to double", () => {
    expect(resultView(result({ total: 28, puzzle: 28, multiplier: 2, outcome: "gain" }))).toMatchObject({ net: 28, multiplier: 2 });
    expect(resultView(result({ lost: 4, multiplier: 2, outcome: "loss" }))).toMatchObject({ net: -4, multiplier: 1 });
  });

  it("shows no number on a replay, an already lost puzzle, or before the sync", () => {
    expect(resultView(result({ outcome: "replay" }, { revealed_tile_index: null }))).toMatchObject({ heading: "solved", net: null });
    expect(resultView(result({ outcome: "spent" }))).toMatchObject({ heading: "solved", net: null });
    expect(resultView(result({ outcome: "loss" }, { pending: true }))).toMatchObject({ heading: "hard", net: null });
  });

  it("reads an older server's result, which has no outcome", () => {
    expect(resultView(result({ total: 12, lost: undefined }))).toMatchObject({ heading: "solved", net: 12 });
    expect(resultView(result({ lost: undefined }))).toMatchObject({ heading: "solved", net: null });
  });
});

describe("solveMarks", () => {
  const breakdown = { coins: 15, base: 10, difficulty: 1, accuracy: 100, time: 1, streak: 1.5, hints: 1 };
  const fills = (over: Partial<typeof breakdown>, extra: Partial<SaveAttemptResult> = {}) => {
    const solve = solveMarks(result({ outcome: "gain", breakdown: { ...breakdown, ...over } }, extra));
    return solve && { fills: solve.marks.map((mark) => mark.fill), streak: solve.streak, masterpiece: solve.masterpiece };
  };

  it("is a masterpiece only with all three full, whatever the puzzle's difficulty", () => {
    expect(fills({ difficulty: 0.5 })).toEqual({ fills: [1, 1, 1], streak: 5, masterpiece: true });
    expect(fills({ streak: 1.4 })).toEqual({ fills: [1, 1, 0.8], streak: 4, masterpiece: false });
    expect(fills({ time: 0.999 })?.masterpiece).toBe(false);
    expect(fills({ hints: 0.5 })?.masterpiece).toBe(false);
  });

  it("spreads the time over the whole bar", () => {
    expect(fills({ time: 0.8 })?.fills[1]).toBe(0);
    expect(fills({ time: 0.9 })?.fills[1]).toBe(0.5);
  });

  it("stands empty and dim after a loss", () => {
    const solve = solveMarks(result({ outcome: "loss", lost: 4 }));
    expect(solve).toMatchObject({ dim: true, masterpiece: false, streak: 0 });
    expect(solve?.marks.every((mark) => mark.fill === 0)).toBe(true);
  });

  it("is not there when nothing was at stake, or it waits for the sync", () => {
    expect(solveMarks(result({ outcome: "replay" }))).toBeNull();
    expect(solveMarks(result({ outcome: "spent" }))).toBeNull();
    expect(fills({}, { pending: true })).toBeNull();
  });
});

describe("formatNet", () => {
  it("signs the number", () => {
    expect([12, -4, 0].map(formatNet)).toEqual(["+12", "−4", "0"]);
  });
});

describe("solveAccuracy", () => {
  it("is 100 for a clean solve", () => {
    expect(solveAccuracy({ correctMoveCount: 3, wrongMoveCount: 0, hintCount: 0 })).toBe(100);
  });

  it("takes off for wrong moves and hints per player move", () => {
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

describe("quietSolve", () => {
  it("gives a replay its accuracy bar and the reason nothing is earned", () => {
    expect(quietSolve(result({ outcome: "replay" }), 83.4)).toEqual({ reason: "replay", accuracy: 0.83 });
    expect(quietSolve(result({ outcome: "spent" }), 100)).toEqual({ reason: "spent", accuracy: 1 });
  });

  it("is nothing for a solve at stake, or one waiting for the sync", () => {
    expect(quietSolve(result({ total: 14, outcome: "gain" }), 100)).toBeNull();
    expect(quietSolve(result({ outcome: "replay" }, { pending: true }), 100)).toBeNull();
  });
});

describe("pieceProgress", () => {
  const section = (open: number, total: number, tiles = open) => ({ tiles_open: open, total_tiles: total, tiles: Array.from({ length: tiles }, (_, i) => ({ tile_index: i, url: null })) });

  it("counts the new piece once, before and after the map has heard of it", () => {
    for (const total of [9, 12, 16, 24]) {
      expect(pieceProgress(section(3, total), 7)).toEqual({ before: 3, after: 4, total });
      expect(pieceProgress(section(4, total), 3)).toEqual({ before: 3, after: 4, total });
    }
  });

  it("ends on the whole painting", () => {
    expect(pieceProgress(section(8, 9), 8)).toEqual({ before: 8, after: 9, total: 9 });
    expect(pieceProgress(section(9, 9), 8)).toEqual({ before: 8, after: 9, total: 9 });
  });
});
