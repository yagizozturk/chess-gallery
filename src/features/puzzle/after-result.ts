import type { SaveAttemptResult } from "@/api/types";
import { isStreakMilestone } from "@/features/puzzle/puzzle-streak-goal";

// What follows the result screen (specs/041-result-polish): one full screen at the most, a new title before
// the day streak before the puzzle streak. A streak left out is told on the map (streak-news.ts). Plain data,
// so the tests read it without the screens.

/** A streak the map tells in a toast. */
export type StreakNews = { kind: "day" | "puzzle"; count: number };

export type AfterResult = {
  screen: "title" | "day" | "puzzle" | null;
  /** The streak left out; the day streak when both were. */
  news: StreakNews | null;
};

/** The first day is no streak yet. */
const FIRST_STREAK_DAY = 2;

/**
 * The streaks this solve has to tell, the more important first: the day streak at the day's first solve, the
 * puzzle streak when a clean first solve reaches a milestone (not offline, where it waits for the sync).
 */
function streaksOf(result: SaveAttemptResult): StreakNews[] {
  const streaks: StreakNews[] = [];
  const day = result.day_streak;
  if (day?.first_today && day.count >= FIRST_STREAK_DAY) streaks.push({ kind: "day", count: day.count });
  if (result.clean && result.rated && !result.pending && isStreakMilestone(result.streak.current)) {
    streaks.push({ kind: "puzzle", count: result.streak.current });
  }
  return streaks;
}

/** `newTitle`: the solve brought a new title. After a painting's last tile the map celebrates it: no streak screen before that. */
export function afterResult(result: SaveAttemptResult, newTitle: boolean): AfterResult {
  const streaks = streaksOf(result);
  const shown = newTitle || result.section_completed ? null : (streaks.shift()?.kind ?? null);
  return { screen: newTitle ? "title" : shown, news: streaks[0] ?? null };
}
