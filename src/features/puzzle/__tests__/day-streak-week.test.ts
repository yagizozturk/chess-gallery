import { describe, expect, it } from "@jest/globals";


import { istanbulWeekday, previewDayStreak, weekDayStates } from "@/features/puzzle/day-streak-week";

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

describe("previewDayStreak", () => {
  it("marks the days of this week that the streak covers", () => {
    expect(previewDayStreak(3, 4)).toEqual({
      count: 3,
      first_today: true,
      today: 4,
      week: [false, false, true, true, true, false, false],
    });
  });

  it("stops at Monday when the streak is longer than the week so far", () => {
    expect(previewDayStreak(40, 2).week).toEqual([true, true, true, false, false, false, false]);
  });

  it("shows one day for a player with no streak", () => {
    expect(previewDayStreak(0, 0)).toMatchObject({ count: 1, week: [true, false, false, false, false, false, false] });
  });
});

describe("istanbulWeekday", () => {
  it("counts from Monday", () => {
    expect(istanbulWeekday(new Date("2026-12-21T09:00:00Z"))).toBe(0);
    expect(istanbulWeekday(new Date("2026-12-27T09:00:00Z"))).toBe(6);
  });

  it("uses Istanbul's day, not UTC's", () => {
    // Sunday 22:30 UTC is already Monday 01:30 in Istanbul.
    expect(istanbulWeekday(new Date("2026-12-20T22:30:00Z"))).toBe(0);
  });
});
