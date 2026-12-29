import type { Boost } from "@/api/types";

/**
 * Milliseconds left of the x2, 0 when it is over. By the server's clock when the journey was fetched
 * (`fetchedAt`, this phone's Date.now() then), so a phone with a wrong clock counts right too.
 */
export function boostLeftMs(boost: Boost | null | undefined, fetchedAt: number, now: number): number {
  if (!boost) return 0;
  const left = Date.parse(boost.ends_at) - Date.parse(boost.now) - (now - fetchedAt);
  return Number.isFinite(left) ? Math.max(0, left) : 0;
}

/** "14:32"; the second under way still counts, so it ends on 0:00. */
export function formatCountdown(ms: number): string {
  const seconds = Math.ceil(Math.max(0, ms) / 1000);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}
