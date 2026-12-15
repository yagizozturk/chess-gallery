import type { StartLevel } from "@/api/types";

// Titles and descriptions live in i18n (levels.<value>). The rating behind each level
// (beginner 800 … expert 2000) is server-side and never shown.
export const START_LEVELS: readonly StartLevel[] = ["beginner", "easy", "medium", "hard", "expert"];

