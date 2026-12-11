import type { Journey, JourneySection, SectionChapter } from "@/api/types";

// The map as one flat list: for every section a header band, then its steps from 1 down to the final.
// Every row has a fixed height, so the list can jump straight to any step.

export const HEADER_HEIGHT = 112;
export const STEP_HEIGHT = 104;
export const FINAL_HEIGHT = 172;

type RowPlace = { key: string; sectionIndex: number; offset: number; height: number };
export type HeaderRow = RowPlace & { type: "header" };
export type StepRow = RowPlace & { type: "step"; stepIndex: number };
export type MapRow = HeaderRow | StepRow;

export type MapRows = {
  rows: MapRow[];
  /** Rows of the header bands. */
  headerIndices: number[];
};

export function buildMapRows(sections: JourneySection[]): MapRows {
  const rows: MapRow[] = [];
  const headerIndices: number[] = [];
  let offset = 0;
  sections.forEach((section, sectionIndex) => {
    headerIndices.push(rows.length);
    rows.push({ type: "header", key: section.section_id, sectionIndex, offset, height: HEADER_HEIGHT });
    offset += HEADER_HEIGHT;
    section.chapters.forEach((chapter, stepIndex) => {
      const height = chapter.is_final ? FINAL_HEIGHT : STEP_HEIGHT;
      rows.push({ type: "step", key: chapter.chapter_id, sectionIndex, stepIndex, offset, height });
      offset += height;
    });
  });
  return { rows, headerIndices };
}

/**
 * The step the map points the player to: the next one in the section being played. With every section
 * finished, the first step left open in a painting that was guessed early. null: nothing left to play.
 */
export function currentChapterId(journey: Journey): string | null {
  const focus = journey.sections.find((section) => section.section_id === journey.focus_section_id);
  return focus?.next_chapter_id ?? journey.sections.find((section) => section.next_chapter_id)?.next_chapter_id ?? null;
}

/**
 * completed; current: the one the map points to; open: also playable (a guessed painting's next step,
 * while the map already points to the next section); locked.
 */
export type StepState = "completed" | "current" | "open" | "locked";

export function stepState(chapter: SectionChapter, section: JourneySection, currentId: string | null): StepState {
  if (chapter.completed) return "completed";
  if (chapter.chapter_id === currentId) return "current";
  return chapter.chapter_id === section.next_chapter_id ? "open" : "locked";
}

/** The section whose band is at the top when the list is scrolled to y. */
export function sectionIndexAt({ rows, headerIndices }: MapRows, y: number): number {
  let found = 0;
  for (const index of headerIndices) {
    const row = rows[index]!;
    if (row.offset > y) break;
    found = row.sectionIndex;
  }
  return found;
}

/** Where a step is when it is off screen; null while it can be seen (below the band, above the bottom). */
export function stepDirection(row: MapRow, y: number, viewportHeight: number): "up" | "down" | null {
  const middle = row.offset + Math.min(row.height, STEP_HEIGHT) / 2;
  if (middle < y + HEADER_HEIGHT) return "up";
  return middle > y + viewportHeight ? "down" : null;
}

/** Horizontal centre of a step: the route swings left and right; the final sits in the middle. */
export function stepCenterX(stepIndex: number, isFinal: boolean, width: number): number {
  if (isFinal) return width / 2;
  return width / 2 + Math.min(110, width * 0.26) * Math.sin((stepIndex + 1) * 0.95);
}
