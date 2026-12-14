import type { JourneySection } from "@/api/types";

/** The gallery's filter (specs/018-gallery). */
export type GalleryFilter = "all" | "unlocked" | "locked";

/** A painting on the gallery wall. number: 1-based position on the map ("Section 5"). */
export type GalleryItem = { section: JourneySection; number: number };

/**
 * A painting is unlocked once it is revealed: guessed, or every step of its section done. The same rule
 * that lifts "Painting ?" on the map. Map order.
 */
export function galleryItems(sections: JourneySection[], filter: GalleryFilter): GalleryItem[] {
  return sections
    .map((section, index) => ({ section, number: index + 1 }))
    .filter(({ section }) => filter === "all" || (filter === "unlocked") === section.revealed);
}

export function unlockedCount(sections: JourneySection[]): number {
  return sections.filter((section) => section.revealed).length;
}

/** Steps solved in the section: one puzzle each. */
export function solvedCount(section: JourneySection): number {
  return section.chapters.filter((chapter) => chapter.completed).length;
}
