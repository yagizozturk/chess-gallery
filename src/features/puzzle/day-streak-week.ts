import type { DayStreak } from "@/api/types";

export type WeekDayState = "done" | "today" | "empty";

/**
 * The week's coins, Monday first (specs/024-day-streak-screen): a past day with a solve is done, today is
 * lit once the screen has added it (empty before), every other day is empty.
 */
export function weekDayStates(streak: Pick<DayStreak, "week" | "today">, todayLit: boolean): WeekDayState[] {
  return Array.from({ length: 7 }, (_, index) => {
    if (index === streak.today) return todayLit ? "today" : "empty";
    return index < streak.today && streak.week[index] ? "done" : "empty";
  });
}

/**
 * The day streak screen's data outside a solve (the preview opened from Profile): as if today's first
 * solve had just made the streak `count` days long. The days of this week inside that streak are solved.
 * `today` is 0 (Monday) to 6 (Sunday).
 */
export function previewDayStreak(count: number, today: number): DayStreak {
  const days = Math.max(1, count);
  return {
    count: days,
    first_today: true,
    today,
    week: Array.from({ length: 7 }, (_, index) => index <= today && today - index < days),
  };
}

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

/**
 * Today's place in the week, 0 (Monday) to 6 (Sunday), in Europe/Istanbul like the server's days; the
 * phone's own day where the engine cannot tell Istanbul's.
 */
export function istanbulWeekday(now: Date): number {
  try {
    const name = new Intl.DateTimeFormat("en-US", { timeZone: "Europe/Istanbul", weekday: "short" }).format(now);
    const index = WEEKDAYS.indexOf(name);
    if (index >= 0) return index;
  } catch {
    // no time zone data: fall through
  }
  return (now.getDay() + 6) % 7;
}
