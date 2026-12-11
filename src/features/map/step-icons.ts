import type { LucideIcon } from "lucide-react-native";
import BookOpen from "lucide-react-native/icons/book-open";
import Star from "lucide-react-native/icons/star";
import Swords from "lucide-react-native/icons/swords";
import Trophy from "lucide-react-native/icons/trophy";

import type { PuzzleType } from "@/api/types";

/** The icon of each step type (chapters.type in the database). */
const stepIcons: Record<PuzzleType, LucideIcon> = {
  tactic: Swords,
  opening: BookOpen,
  famous_game: Trophy,
};

/** A type added to the database after this build of the app gets a star. */
export function stepIcon(type: PuzzleType): LucideIcon {
  return stepIcons[type] ?? Star;
}
