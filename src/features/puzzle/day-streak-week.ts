import type { DayStreak } from "@/api/types";

export type WeekDayState = "done" | "today" | "empty";

/**
 * The week's coins, Monday first (specs/024-day-streak-screen): a past day with a solve is done, today is
 * lit once the screen has added it (empty before, and without a solve), every other day is empty.
 */
export function weekDayStates(streak: Pick<DayStreak, "week" | "today">, todayLit: boolean): WeekDayState[] {
  return Array.from({ length: 7 }, (_, index) => {
    if (index === streak.today) return todayLit && streak.week[index] ? "today" : "empty";
    return index < streak.today && streak.week[index] ? "done" : "empty";
  });
}

// The server's days are Europe/Istanbul's, UTC+3 all year (no daylight saving since 2016).
const ISTANBUL_MS = 3 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

/** The day of an instant in Istanbul, counted from 1 January 1970 (a Thursday). */
const istanbulDay = (ms: number) => Math.floor((ms + ISTANBUL_MS) / DAY_MS);
/** 0 (Monday) to 6 (Sunday). */
const weekday = (day: number) => (day + 3) % 7;

/** When this week began: Monday 00:00 in Istanbul. */
export function weekStart(now: Date): Date {
  const today = istanbulDay(now.getTime());
  return new Date((today - weekday(today)) * DAY_MS - ISTANBUL_MS);
}

/**
 * The player's own week, as the server's day_streak_week gives it after a solve: `solvedAt` are the times
 * of the solves since weekStart, `count` the day streak now.
 */
export function dayStreakOf(count: number, solvedAt: string[], now: Date): DayStreak {
  const today = istanbulDay(now.getTime());
  const monday = today - weekday(today);
  const solved = new Set(solvedAt.map((time) => istanbulDay(new Date(time).getTime()) - monday));
  return {
    count,
    first_today: false,
    today: weekday(today),
    week: Array.from({ length: 7 }, (_, index) => solved.has(index)),
  };
}
