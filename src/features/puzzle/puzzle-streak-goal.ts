// The puzzle streak screen's milestones (specs/033-puzzle-streak-screen): the clean streak (puzzles in a
// row with no wrong move and no hint) is celebrated at 3, 5, 10 and every 5 after that.

/** The streak this solve reached is one to celebrate. */
export function isStreakMilestone(streak: number): boolean {
  return streak === 3 || streak === 5 || (streak >= 10 && streak % 5 === 0);
}

/** The first milestone after this streak. */
export function nextStreakMilestone(streak: number): number {
  if (streak < 3) return 3;
  if (streak < 5) return 5;
  return (Math.floor(streak / 5) + 1) * 5;
}

/** Coins on the card at the most. */
const MAX_COINS = 10;

export type StreakCoin = "done" | "now" | "ahead";

/**
 * The coins toward the next milestone: the puzzles that end at it, ten at the most (3 → 5: five coins,
 * 5 → 10: ten, 10 → 15: the 6th to the 15th). Solved before: done; this solve: now; still to play: ahead.
 * Before the tick (`ticked` false) this solve's coin is still ahead.
 */
export function streakCoins(streak: number, ticked: boolean): { goal: number; left: number; coins: StreakCoin[] } {
  const goal = nextStreakMilestone(streak);
  const count = Math.min(goal, MAX_COINS);
  const first = goal - count + 1;
  const coins = Array.from({ length: count }, (_, i): StreakCoin => {
    const puzzle = first + i;
    if (puzzle < streak) return "done";
    if (puzzle === streak) return ticked ? "now" : "ahead";
    return "ahead";
  });
  return { goal, left: goal - streak, coins };
}
