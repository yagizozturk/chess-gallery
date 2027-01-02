// The puzzle streak screen's milestones (specs/033-puzzle-streak-screen, specs/041-result-polish): the clean
// streak (puzzles in a row with no wrong move and no hint) is celebrated at 5, 10, 25, 50, 100 and every 50
// after that.

const MILESTONES = [5, 10, 25, 50, 100];
const STEP = 50;

/** The streak this solve reached is one to celebrate. */
export function isStreakMilestone(streak: number): boolean {
  return MILESTONES.includes(streak) || (streak > 100 && streak % STEP === 0);
}

/** The first milestone after this streak. */
export function nextStreakMilestone(streak: number): number {
  return MILESTONES.find((milestone) => milestone > streak) ?? (Math.floor(streak / STEP) + 1) * STEP;
}

/** Coins on the card at the most. */
const MAX_COINS = 10;
/** On a long way to the goal: the solves before this one, and those right after it. */
const BEFORE = 4;
const AFTER = 3;

/** gap: the solves left out between the coins and the goal. */
export type StreakCoin = "done" | "now" | "ahead" | "gap";

/**
 * The coins toward the next milestone. Close to it (fewer than ten to go), the puzzles that end at it, ten at the most
 * (2 → 5: five coins, 5 → 10: ten). Farther, this solve with those around it, a gap and the goal's own coin.
 * Solved before: done; this solve: now; still to play: ahead. Before the tick (`ticked` false) this solve's
 * coin is still ahead.
 */
export function streakCoins(streak: number, ticked: boolean): { goal: number; left: number; coins: StreakCoin[] } {
  const goal = nextStreakMilestone(streak);
  const left = goal - streak;
  const coin = (puzzle: number): StreakCoin => (puzzle < streak ? "done" : puzzle === streak && ticked ? "now" : "ahead");
  const row = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => coin(from + i));
  const coins: StreakCoin[] =
    left < MAX_COINS
      ? row(Math.max(1, goal - MAX_COINS + 1), goal)
      : [...row(Math.max(1, streak - BEFORE), streak + AFTER), "gap", "ahead"];
  return { goal, left, coins };
}
