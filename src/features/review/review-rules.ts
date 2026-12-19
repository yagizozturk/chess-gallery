// When the App Store review prompt may show (specs/029-growth-basics, FR-010). Pure, so it is tested
// apart from the storage and StoreKit (review.ts).

/** At most one prompt in this many days (Apple allows three a year on top of it). */
export const REVIEW_COOLDOWN_DAYS = 90;
/** A player who knows the game: this many completed sections… */
export const MIN_COMPLETED_SECTIONS = 2;
/** …or the app opened on this many different days. */
export const MIN_ACTIVE_DAYS = 3;
/** Not right after a setback (a wrong guess, a given-up puzzle, an error screen): this long after one. */
export const SETBACK_QUIET_MS = 5 * 60_000;
/** The active days kept on the device: only the count up to MIN_ACTIVE_DAYS matters. */
export const ACTIVE_DAYS_KEPT = 30;

const DAY_MS = 24 * 60 * 60_000;

export type ReviewFacts = {
  /** Epoch ms. */
  now: number;
  /** The last prompt, epoch ms; null if never. */
  lastAskedAt: number | null;
  completedSections: number;
  /** Distinct local days the app was used. */
  activeDays: number;
  /** The last setback, epoch ms; null if none this session. */
  lastSetbackAt: number | null;
};

/** Every condition at once: an engaged player, nothing asked for 90 days, no setback just now. */
export function reviewDue({ now, lastAskedAt, completedSections, activeDays, lastSetbackAt }: ReviewFacts): boolean {
  const engaged = completedSections >= MIN_COMPLETED_SECTIONS || activeDays >= MIN_ACTIVE_DAYS;
  if (!engaged) return false;
  // A date in the future (the clock was turned back) counts as recent.
  if (lastAskedAt !== null && now - lastAskedAt < REVIEW_COOLDOWN_DAYS * DAY_MS) return false;
  if (lastSetbackAt !== null && now - lastSetbackAt < SETBACK_QUIET_MS) return false;
  return true;
}

/** The device's local day, "2026-12-19". */
export function localDay(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** The days with today in, oldest first, at most ACTIVE_DAYS_KEPT. */
export function withActiveDay(days: readonly string[], today: string): string[] {
  if (days.includes(today)) return [...days];
  return [...days, today].sort().slice(-ACTIVE_DAYS_KEPT);
}

const DAY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

/** The stored days; anything unreadable counts as none. */
export function parseActiveDays(stored: string | null): string[] {
  if (!stored) return [];
  try {
    const value: unknown = JSON.parse(stored);
    return Array.isArray(value) ? [...new Set(value.filter((day): day is string => typeof day === "string" && DAY_PATTERN.test(day)))] : [];
  } catch {
    return [];
  }
}

/** A stored epoch ms; null if missing or unreadable. */
export function parseTime(stored: string | null): number | null {
  if (!stored) return null;
  const value = Number(stored);
  return Number.isFinite(value) && value > 0 ? value : null;
}
