import type { Language } from "@/i18n";

export const queryKeys = {
  profile: (userId: string) => ["profile", userId] as const,
  /** Prefix of every journey query. */
  journeyAll: ["journey"] as const,
  journey: (locale: Language) => ["journey", locale] as const,
  /** Prefix of every section-state query. */
  sectionStates: ["section-state"] as const,
  /** Prefix of one section's queries (all locales). */
  sectionStateAll: (sectionId: string) => ["section-state", sectionId] as const,
  sectionState: (sectionId: string, locale: Language) => ["section-state", sectionId, locale] as const,
  nextPuzzle: (chapterId: string) => ["next-puzzle", chapterId] as const,
};
