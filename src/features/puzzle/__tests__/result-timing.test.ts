import { describe, expect, it } from "@jest/globals";

import { fillPlan, RESULT_TIMING as T } from "@/features/puzzle/result-timing";
import { RULES } from "@/features/titles/__tests__/rules-fixture";
import { fillLegs } from "@/features/titles/title-rules";

const plan = (before: number, after: number) => fillPlan(fillLegs(before, after, RULES));

describe("fillPlan", () => {
  it("runs a little past the mark and settles, in the time of the fill", () => {
    const { moves, totalMs } = plan(120, 160);
    expect(moves.map((move) => move.kind)).toEqual(["fill", "settle"]);
    expect(moves[0]!.to).toBeGreaterThan(0.5);
    expect(moves[1]!.to).toBe(0.5);
    expect(totalMs).toBe(T.fillMs);
  });

  it("sinks in one calm move", () => {
    expect(plan(160, 140).moves).toEqual([{ to: 0.25, ms: T.fillMs, kind: "fill", leg: 0, at: 0.25 }]);
  });

  it("stays where it is for nothing earned", () => {
    expect(plan(160, 160)).toEqual({ moves: [], totalMs: T.fillMs });
  });

  it("fills up, shines and empties at each level passed", () => {
    const { moves, totalMs } = plan(110, 140);
    expect(moves.map((move) => move.kind)).toEqual(["fill", "shine", "drain", "fill", "settle"]);
    expect(moves[2]!.to).toBe(0);
    expect(totalMs).toBe(moves.reduce((sum, move) => sum + move.ms, 0));
    // Two levels in one go still end soon.
    expect(plan(10, 90).totalMs).toBeLessThan(3000);
  });

  it("says where the total stands after each move, never past its end", () => {
    expect(plan(110, 140).moves.map(({ leg, at }) => [leg, at])).toEqual([
      [0, 1],
      [0, 1],
      [0, 1],
      [1, 0.25],
      [1, 0.25],
    ]);
  });

  it("ends on an empty tube when the total is exactly the next threshold", () => {
    expect(plan(110, 120).moves.at(-1)).toMatchObject({ to: 0, kind: "drain" });
  });
});
