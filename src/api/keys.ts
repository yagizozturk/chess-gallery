import type { LeaderboardPeriod } from "@/api/types";
import type { Language } from "@/i18n";

export const queryKeys = {
  profile: (userId: string) => ["profile", userId] as const,
  /** Prefix of the rating query. */
  ratingAll: ["rating"] as const,
  rating: (userId: string) => ["rating", userId] as const,
  /** Prefix of every journey query. */
  journeyAll: ["journey"] as const,
  journey: (locale: Language) => ["journey", locale] as const,
  chapterPreview: (chapterId: string) => ["chapterPreview", chapterId] as const,
  /** A wheel's game (specs/036-bonus-games). */
  bonus: (wheelId: string) => ["bonus", wheelId] as const,
  /** Prefix of both leaderboards. */
  leaderboardAll: ["leaderboard"] as const,
  leaderboard: (period: LeaderboardPeriod) => ["leaderboard", period] as const,
};
