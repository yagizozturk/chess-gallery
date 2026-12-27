import type { BonusInfo } from "@/api/types";

/**
 * The brushes a famous game still pays after this many hints (specs/034-bonus-games). The same sum as
 * private.reward_bonus, which has the last word.
 */
export function prizeAfterHints({ coins, hint_cost, min_coins }: BonusInfo["reward"], hints: number): number {
  return Math.max(coins - hints * hint_cost, Math.min(coins, min_coins));
}
