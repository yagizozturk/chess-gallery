import type { Journey, JourneySection, SectionChapter } from "@/api/types";

// The map as one flat list: for every section a header band, then its steps from 1 down to the final.
// Every row has a fixed height, so the list can jump straight to any step.

/** The section band: a raised card with room around it (section-band.tsx). */
export const HEADER_HEIGHT = 132;
export const STEP_HEIGHT = 88;
export const FINAL_HEIGHT = 168;

/** Widths of the buttons. */
export const STEP_SIZE = 72;
export const FINAL_SIZE = 96;

/** centerY: middle of the band or button, from the top of the row. */
type RowPlace = { key: string; sectionIndex: number; offset: number; height: number; centerY: number };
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
    rows.push({ type: "header", key: section.section_id, sectionIndex, offset, height: HEADER_HEIGHT, centerY: HEADER_HEIGHT / 2 });
    offset += HEADER_HEIGHT;
    section.chapters.forEach((chapter, stepIndex) => {
      const height = chapter.is_final ? FINAL_HEIGHT : STEP_HEIGHT;
      const centerY = chapter.is_final ? 56 : STEP_HEIGHT / 2;
      rows.push({ type: "step", key: chapter.chapter_id, sectionIndex, stepIndex, offset, height, centerY });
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
  const middle = row.offset + row.centerY;
  if (middle < y + HEADER_HEIGHT) return "up";
  return middle > y + viewportHeight ? "down" : null;
}

// The route: an S of even bends, the first to the left. Every section starts and ends in the middle, so
// a bend takes about four steps, stretched or squeezed a little to fit the section's number of steps.

const STEPS_PER_BEND = 4;

function bendCount(steps: number): number {
  return Math.max(1, Math.round((steps - 1) / STEPS_PER_BEND));
}

/** How far a bend leans out from the middle. */
function bendDepth(width: number): number {
  return Math.min(90, width * 0.16);
}

/** Horizontal centre of a step. */
export function stepCenterX(stepIndex: number, steps: number, width: number): number {
  if (steps < 2) return width / 2;
  return width / 2 - bendDepth(width) * Math.sin((Math.PI * bendCount(steps) * stepIndex) / (steps - 1));
}

const MAX_DECORATION = 160;
const DECORATION_GAP = 12;

/** A square place for a decoration in the hollow of a bend. */
export type SidePlace = {
  side: "left" | "right";
  size: number;
  left: number;
  /** The step row that draws it, and its top in that row (negative: it reaches up over the rows before). */
  stepIndex: number;
  top: number;
};

/**
 * One place per bend, from the top down, on the side the route leans away from. A place is taller than
 * a row and every row paints over the ones before it, so the lowest row it touches is the one to draw it.
 */
export function sidePlaces(steps: number, width: number): SidePlace[] {
  if (steps < 2) return [];
  const bends = bendCount(steps);
  // The free width next to the steps around the middle of the bend, which lean out at least half as far.
  const free = width / 2 + bendDepth(width) / 2 - STEP_SIZE / 2;
  const size = Math.min(MAX_DECORATION, free - 2 * DECORATION_GAP);
  return Array.from({ length: bends }, (_, bend) => {
    const side = bend % 2 === 0 ? "right" : "left";
    const centerY = ((bend + 0.5) * (steps - 1) * STEP_HEIGHT) / bends + STEP_HEIGHT / 2;
    const stepIndex = Math.min(steps - 1, Math.ceil((centerY + size / 2) / STEP_HEIGHT) - 1);
    const inset = (free - size) / 2;
    return {
      side,
      size,
      left: side === "left" ? inset : width - inset - size,
      stepIndex,
      top: centerY - size / 2 - stepIndex * STEP_HEIGHT,
    };
  });
}
