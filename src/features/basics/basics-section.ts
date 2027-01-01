import type { Journey, JourneySection } from "@/api/types";
import { type BasicsState, nextLesson } from "@/features/basics/basics-state";
import { BASICS_COLS, BASICS_ROWS, BASICS_TILES } from "@/features/basics/grid";
import { LESSONS } from "@/features/basics/lessons";
import { basicsPainting, basicsTileUrl } from "@/features/basics/painting";

// "Learn the Basics" on the map (specs/038-learn-the-basics): a section made on the phone, in the shape of
// the server's, so the map, the viewer and the gallery draw it like any other. Its steps are the lessons
// (chapter_id: the lesson's id). It stands before the first section and has no number: the others keep theirs.

export const BASICS_SECTION_ID = "basics";

export function isBasics(section: Pick<JourneySection, "section_id">): boolean {
  return section.section_id === BASICS_SECTION_ID;
}

export function basicsSection(done: readonly string[]): JourneySection {
  const solved = LESSONS.filter(({ id }) => done.includes(id));
  const finished = solved.length === LESSONS.length;
  return {
    section_id: BASICS_SECTION_ID,
    order_index: 0,
    grid_rows: BASICS_ROWS,
    grid_cols: BASICS_COLS,
    total_tiles: BASICS_TILES,
    status: finished ? "completed" : "active",
    tiles_open: solved.length,
    guessed_correctly: false,
    revealed: finished,
    tiles: solved.map(({ tile }) => ({ tile_index: tile, url: basicsTileUrl(tile) })),
    chapters: LESSONS.map(({ id }, index) => ({
      chapter_id: id,
      order_index: index + 1,
      type: "tactic",
      is_final: index === LESSONS.length - 1,
      completed: done.includes(id),
    })),
    next_chapter_id: nextLesson(done)?.id ?? null,
    can_guess: false,
    painting: basicsPainting(finished),
    decorations: [],
    gate: null,
    name: null,
  };
}

/** Every lesson done. */
export const FINISHED_BASICS = basicsSection(LESSONS.map(({ id }) => id));

/**
 * The journey with the lessons in front of it, for the player who has them. While they go on every other
 * section is locked, and the map points to the next lesson. Skipped, or never theirs: the journey as it is.
 */
export function withBasics(journey: Journey, state: BasicsState): Journey {
  if (state.kind === "finished") return { ...journey, sections: [FINISHED_BASICS, ...journey.sections] };
  if (state.kind !== "active") return journey;
  return {
    ...journey,
    focus_section_id: BASICS_SECTION_ID,
    sections: [
      basicsSection(state.done),
      ...journey.sections.map((section) => ({ ...section, status: "locked" as const, next_chapter_id: null, can_guess: false })),
    ],
  };
}
