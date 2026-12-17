import type { SaveAttemptResult } from "@/api/types";

// What the solved popup says under the brushes. Plain data, so the tests read it without the popup.

export type CoinsNote = "noCoins" | "coinsBoth" | "coinsFinal" | "coinsCollection";

/**
 * The note under the brushes, or null when there is nothing to add. "Already earned" only on a replay:
 * the step was solved before, so this save did not complete it. A first solve with so much help that
 * it earns nothing says nothing.
 */
export function coinsNote(result: Pick<SaveAttemptResult, "coins" | "chapter_completed">): CoinsNote | null {
  const { coins } = result;
  if (coins.total === 0) return result.chapter_completed ? null : "noCoins";
  const finalBonus = coins.final_bonus > 0;
  const collectionBonus = coins.full_collection > 0 || coins.achievements > 0;
  if (finalBonus && collectionBonus) return "coinsBoth";
  if (finalBonus) return "coinsFinal";
  if (collectionBonus) return "coinsCollection";
  // Brushes for the puzzle alone: nothing to say.
  return null;
}

/** "Above your level!" shows when the puzzle is rated at least this much above the player (first clean solve). */
export const ABOVE_LEVEL_MIN = 100;

/**
 * How many points above the player's rating the solved puzzle was, or null when the result screen should
 * not say "Above your level!": a replay (unrated), a solve with a wrong move or a hint (the rating counts it
 * as a fail), or a puzzle less than ABOVE_LEVEL_MIN above the player.
 */
export function aboveLevelBy(
  result: Pick<SaveAttemptResult, "rated" | "clean" | "rating_before">,
  puzzleRating: number | null,
): number | null {
  if (!result.rated || !result.clean || result.rating_before === null || puzzleRating === null) return null;
  const by = Math.round(puzzleRating - result.rating_before);
  return by >= ABOVE_LEVEL_MIN ? by : null;
}

/**
 * The solve's accuracy, 0–100, as private.puzzle_coins counts it for the brushes: each wrong move per
 * player move takes up to 70, each hint up to 50. The server's own figure comes with the brushes
 * (coins.breakdown.accuracy) and wins when there is one; a replay earns none, so the app works it out.
 */
export function solveAccuracy(counts: { correctMoveCount: number; wrongMoveCount: number; hintCount: number }): number {
  const moves = Math.max(counts.correctMoveCount, 1);
  const accuracy = 100 - Math.min(counts.wrongMoveCount / moves, 1) * 70 - Math.min(counts.hintCount / moves, 1) * 50;
  return Math.round(Math.min(100, Math.max(0, accuracy)));
}

/** The time on the result screen: whole seconds under a minute ("24" → "24s"), then "m:ss". */
export function formatSolveTime(seconds: number): { minutes: number; seconds: number } | { seconds: number } {
  const whole = Math.max(0, Math.round(seconds));
  if (whole < 60) return { seconds: whole };
  return { minutes: Math.floor(whole / 60), seconds: whole % 60 };
}
