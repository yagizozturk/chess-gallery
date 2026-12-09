import type { StartLevel } from "@/api/types";

// Titles and descriptions live in i18n (levels.<value>). The rating behind each level
// (beginner 800 … expert 2000) is server-side and never shown.
export const START_LEVELS: readonly StartLevel[] = ["beginner", "easy", "medium", "hard", "expert"];

export function isStartLevel(value: unknown): value is StartLevel {
  return typeof value === "string" && START_LEVELS.some((level) => level === value);
}
