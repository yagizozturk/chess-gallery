import type { StartLevel } from "@/api/types";

// Titles and descriptions live in i18n (levels.<value>). The rating behind each level
// (beginner 800 … expert 2000) is server-side and never shown.
export const START_LEVELS: readonly StartLevel[] = ["beginner", "easy", "medium", "hard", "expert"];

/**
 * The level a rating falls in, by the Elo ranges the onboarding shows (levels.<value>.elo): under 600
 * beginner, 600–999 easy, 1000–1399 medium, 1400–1799 hard, 1800 and up expert. The puzzle screen names
 * a puzzle's difficulty with it (specs/020-mentor-bubble).
 */
export function levelOfRating(rating: number): StartLevel {
  if (rating < 600) return "beginner";
  if (rating < 1000) return "easy";
  if (rating < 1400) return "medium";
  if (rating < 1800) return "hard";
  return "expert";
}
