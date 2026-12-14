import { describe, expect, it } from "@jest/globals";

import { type ComboStep, comboShown, nextCombo } from "@/features/puzzle/board/effects/combo";

function run(steps: ComboStep[]): number[] {
  const seen: number[] = [];
  steps.reduce((combo, step) => {
    const next = nextCombo(combo, step);
    seen.push(next);
    return next;
  }, 0);
  return seen;
}

describe("combo counter", () => {
  it("counts right moves in a row", () => {
    expect(run(["correct", "correct", "correct"])).toEqual([1, 2, 3]);
  });

  it("starts again from one after a wrong move", () => {
    expect(run(["correct", "correct", "wrong", "correct", "correct"])).toEqual([1, 2, 0, 1, 2]);
  });

  it("ends the run when the puzzle starts over", () => {
    expect(run(["correct", "correct", "reset", "correct"])).toEqual([1, 2, 0, 1]);
  });

  it("shows from the second right move in a row", () => {
    expect([0, 1, 2, 5].map(comboShown)).toEqual([false, false, true, true]);
  });
});
