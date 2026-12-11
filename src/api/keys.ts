import type { Language } from "@/i18n";

export const queryKeys = {
  profile: (userId: string) => ["profile", userId] as const,
  /** Prefix of every journey query. */
  journeyAll: ["journey"] as const,
  journey: (locale: Language) => ["journey", locale] as const,
};
