import type { JourneySection } from "@/api/types";
import { isBasics } from "@/features/basics/basics-section";
import { sectionPlace } from "@/features/map/section-theme";

/** The gallery's filter (specs/018-gallery). */
export type GalleryFilter = "all" | "unlocked" | "locked";

/** A painting on the gallery wall. number: 1-based position on the map ("Section 5"); null: the lessons'. */
export type GalleryItem = { section: JourneySection; number: number | null };

/**
 * A painting is unlocked once it is revealed: guessed, or every step of its section done. The same rule
 * that lifts "Painting ?" on the map. Map order. The painting of "Learn the Basics" hangs here only once
 * the lessons are finished: nobody else hears of it.
 */
export function galleryItems(sections: JourneySection[], filter: GalleryFilter): GalleryItem[] {
  return sections
    .map((section, index) => ({ section, number: sectionPlace(sections, index).number }))
    .filter(({ section }) => section.revealed || !isBasics(section))
    .filter(({ section }) => filter === "all" || (filter === "unlocked") === section.revealed);
}

/** "3 / 40 unlocked": the lessons' painting is an extra one, in neither number. */
export function paintingCounts(sections: JourneySection[]): { unlocked: number; total: number } {
  const counted = sections.filter((section) => !isBasics(section));
  return { unlocked: counted.filter((section) => section.revealed).length, total: counted.length };
}

/** Steps solved in the section: one puzzle each. */
export function solvedCount(section: JourneySection): number {
  return section.chapters.filter((chapter) => chapter.completed).length;
}
