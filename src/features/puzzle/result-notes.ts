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
