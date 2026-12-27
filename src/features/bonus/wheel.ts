import type { BonusGameType } from "@/api/types";

/** The wheel's slices, clockwise from the top. The odds are the server's (app_config), not the slices' size. */
export const WHEEL_GAMES: readonly BonusGameType[] = ["check_bombs", "find_blunder", "finish_like_master", "famous_game"];

/** How far the wheel turns (degrees, clockwise) to stop with the middle of a slice under the pointer at the top. */
export function wheelStop(slice: number, slices: number, turns: number): number {
  return turns * 360 - (slice + 0.5) * (360 / slices);
}
