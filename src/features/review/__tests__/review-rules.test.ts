import { describe, expect, it } from "@jest/globals";

import {
  ACTIVE_DAYS_KEPT,
  localDay,
  parseActiveDays,
  parseTime,
  REVIEW_COOLDOWN_DAYS,
  reviewDue,
  SETBACK_QUIET_MS,
  withActiveDay,
} from "@/features/review/review-rules";

// When the App Store review prompt may show (specs/029-growth-basics, FR-010).

const DAY = 24 * 60 * 60_000;
const NOW = Date.UTC(2026, 11, 19, 12);
/** An engaged player, never asked, no setback: due. */
const BASE = { now: NOW, lastAskedAt: null, completedSections: 2, activeDays: 1, lastSetbackAt: null };

describe("reviewDue", () => {
  it("asks an engaged player who was never asked", () => {
    expect(reviewDue(BASE)).toBe(true);
  });

  it("needs two completed sections or three active days", () => {
    expect(reviewDue({ ...BASE, completedSections: 1, activeDays: 2 })).toBe(false);
    expect(reviewDue({ ...BASE, completedSections: 2, activeDays: 0 })).toBe(true);
    expect(reviewDue({ ...BASE, completedSections: 0, activeDays: 3 })).toBe(true);
  });

  it("asks at most once in 90 days", () => {
    expect(REVIEW_COOLDOWN_DAYS).toBe(90);
    expect(reviewDue({ ...BASE, lastAskedAt: NOW - 89 * DAY })).toBe(false);
    expect(reviewDue({ ...BASE, lastAskedAt: NOW - 90 * DAY })).toBe(true);
    expect(reviewDue({ ...BASE, lastAskedAt: NOW - 400 * DAY })).toBe(true);
  });

  it("counts a prompt dated in the future (the clock was turned back) as recent", () => {
    expect(reviewDue({ ...BASE, lastAskedAt: NOW + DAY })).toBe(false);
  });

  it("never asks right after a setback", () => {
    expect(reviewDue({ ...BASE, lastSetbackAt: NOW - 1000 })).toBe(false);
    expect(reviewDue({ ...BASE, lastSetbackAt: NOW - SETBACK_QUIET_MS + 1 })).toBe(false);
    expect(reviewDue({ ...BASE, lastSetbackAt: NOW - SETBACK_QUIET_MS })).toBe(true);
  });

  it("needs every condition at once", () => {
    expect(reviewDue({ ...BASE, completedSections: 5, activeDays: 10, lastAskedAt: NOW - DAY })).toBe(false);
    expect(reviewDue({ ...BASE, completedSections: 5, activeDays: 10, lastSetbackAt: NOW })).toBe(false);
  });
});

describe("active days", () => {
  it("writes the device's local day", () => {
    expect(localDay(new Date(2026, 0, 5, 23, 59))).toBe("2026-01-05");
    expect(localDay(new Date(2026, 11, 31, 0, 1))).toBe("2026-12-31");
  });

  it("adds a day once, in order", () => {
    expect(withActiveDay([], "2026-12-19")).toEqual(["2026-12-19"]);
    expect(withActiveDay(["2026-12-18", "2026-12-19"], "2026-12-19")).toEqual(["2026-12-18", "2026-12-19"]);
    expect(withActiveDay(["2026-12-20"], "2026-12-19")).toEqual(["2026-12-19", "2026-12-20"]);
  });

  it("keeps only the latest days", () => {
    const days = Array.from({ length: ACTIVE_DAYS_KEPT }, (_, i) => localDay(new Date(2026, 0, 1 + i)));
    const next = withActiveDay(days, "2026-12-19");
    expect(next).toHaveLength(ACTIVE_DAYS_KEPT);
    expect(next[0]).toBe("2026-01-02");
    expect(next.at(-1)).toBe("2026-12-19");
  });

  it("reads what is stored, and nothing from what cannot be read", () => {
    expect(parseActiveDays(null)).toEqual([]);
    expect(parseActiveDays("not json")).toEqual([]);
    expect(parseActiveDays('{"a":1}')).toEqual([]);
    expect(parseActiveDays('["2026-12-18", 5, "yesterday", "2026-12-18", "2026-12-19"]')).toEqual(["2026-12-18", "2026-12-19"]);
  });

  it("reads the last prompt's time", () => {
    expect(parseTime(null)).toBeNull();
    expect(parseTime("abc")).toBeNull();
    expect(parseTime("0")).toBeNull();
    expect(parseTime(String(NOW))).toBe(NOW);
  });
});
