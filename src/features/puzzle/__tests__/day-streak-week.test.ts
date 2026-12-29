import { describe, expect, it } from "@jest/globals";

import { dayStreakOf, weekDayStates, weekStart } from "@/features/puzzle/day-streak-week";

describe("weekDayStates", () => {
  const week = [true, true, false, true, false, false, false];

  it("ticks past days with a solve and lights today", () => {
    expect(weekDayStates({ week, today: 3 }, true)).toEqual(["done", "done", "empty", "today", "empty", "empty", "empty"]);
  });

  it("keeps today empty until it is added", () => {
    expect(weekDayStates({ week, today: 3 }, false)[3]).toBe("empty");
  });

  it("keeps today empty without a solve", () => {
    expect(weekDayStates({ week: [true, false, false, false, false, false, false], today: 1 }, true)[1]).toBe("empty");
  });

  it("never ticks a day after today", () => {
    expect(weekDayStates({ week: [true, false, false, false, false, true, true], today: 0 }, true)).toEqual([
      "today", "empty", "empty", "empty", "empty", "empty", "empty",
    ]);
  });
});

describe("weekStart", () => {
  it("is Monday 00:00 in Istanbul", () => {
    expect(weekStart(new Date("2026-12-24T09:00:00Z")).toISOString()).toBe("2026-12-20T21:00:00.000Z");
    // Sunday 22:30 UTC is already Monday 01:30 in Istanbul.
    expect(weekStart(new Date("2026-12-20T22:30:00Z")).toISOString()).toBe("2026-12-20T21:00:00.000Z");
    expect(weekStart(new Date("2026-12-20T20:59:00Z")).toISOString()).toBe("2026-12-13T21:00:00.000Z");
  });
});

describe("dayStreakOf", () => {
  // A Thursday.
  const now = new Date("2026-12-24T09:00:00Z");

  it("marks the days with a solve, and only those", () => {
    const solves = ["2026-12-21T10:00:00+00:00", "2026-12-23T08:00:00+00:00", "2026-12-23T09:00:00+00:00", "2026-12-24T07:00:00+00:00"];
    expect(dayStreakOf(2, solves, now)).toEqual({
      count: 2,
      first_today: false,
      today: 3,
      week: [true, false, true, true, false, false, false],
    });
  });

  it("puts a late solve on Istanbul's day, not UTC's", () => {
    // Tuesday 22:30 UTC: Wednesday in Istanbul.
    expect(dayStreakOf(1, ["2026-12-22T22:30:00+00:00"], now).week).toEqual([false, false, true, false, false, false, false]);
  });

  it("leaves last week's solves out", () => {
    expect(dayStreakOf(5, ["2026-12-20T20:00:00+00:00"], now).week).not.toContain(true);
  });
});
