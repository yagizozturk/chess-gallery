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
