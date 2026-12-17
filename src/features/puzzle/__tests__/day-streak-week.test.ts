import { describe, expect, it } from "@jest/globals";


import { weekDayStates } from "@/features/puzzle/day-streak-week";

describe("weekDayStates", () => {
  const week = [true, true, false, true, false, false, false];

  it("ticks past days with a solve and lights today", () => {
    expect(weekDayStates({ week, today: 3 }, true)).toEqual(["done", "done", "empty", "today", "empty", "empty", "empty"]);
  });

  it("keeps today empty until it is added", () => {
    expect(weekDayStates({ week, today: 3 }, false)[3]).toBe("empty");
  });

  it("never ticks a day after today", () => {
    expect(weekDayStates({ week: [false, false, false, false, false, true, true], today: 0 }, true)).toEqual([
      "today", "empty", "empty", "empty", "empty", "empty", "empty",
    ]);
  });
});
