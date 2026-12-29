/** Watching a famous game takes no longer than this in all, however long the game is. */
export const WATCH_MS = 14_000;
/** The first position is seen this long before the first move… */
export const WATCH_LEAD_MS = 700;
/** …and the last one this long before the question. */
export const WATCH_END_MS = 700;
/** A short game is not played any slower. */
const SLOWEST_MOVE_MS = 600;

/** From one move to the next. */
export function watchMoveMs(moves: number): number {
  if (moves <= 0) return 0;
  return Math.min(SLOWEST_MOVE_MS, (WATCH_MS - WATCH_LEAD_MS - WATCH_END_MS) / moves);
}
