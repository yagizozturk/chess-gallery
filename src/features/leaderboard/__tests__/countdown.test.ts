import { describe, expect, it } from "@jest/globals";

import { countdown } from "@/features/leaderboard/countdown";

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

describe("countdown", () => {
  it("shows days and hours while more than a day is left", () => {
    expect(countdown(3 * DAY + 12 * HOUR + 30 * MINUTE, 0)).toEqual({ unit: "daysHours", days: 3, hours: 12 });
  });

  it("shows hours and minutes under a day", () => {
    expect(countdown(5 * HOUR + 20 * MINUTE, 0)).toEqual({ unit: "hoursMinutes", hours: 5, minutes: 20 });
  });

  it("rounds up to the minute", () => {
    expect(countdown(DAY - 1, 0)).toEqual({ unit: "daysHours", days: 1, hours: 0 });
    expect(countdown(30_000, 0)).toEqual({ unit: "minutes", minutes: 1 });
  });

  it("stops at zero", () => {
    expect(countdown(0, 5 * MINUTE)).toEqual({ unit: "minutes", minutes: 0 });
  });
});
