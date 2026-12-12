import { describe, expect, it } from "@jest/globals";

import type { Journey, JourneySection } from "@/api/types";
import {
  buildMapRows,
  currentChapterId,
  FINAL_HEIGHT,
  FINAL_SIZE,
  HEADER_HEIGHT,
  sectionIndexAt,
  sidePlaces,
  STEP_HEIGHT,
  STEP_SIZE,
  stepCenterX,
  stepDirection,
  stepState,
} from "@/features/map/map-rows";

/** A section of `total` steps, the first `done` solved. */
function section(id: string, total: number, done: number, overrides: Partial<JourneySection> = {}): JourneySection {
  const locked = overrides.status === "locked";
  return {
    section_id: id,
    order_index: 1,
    grid_rows: 1,
    grid_cols: total,
    total_tiles: total,
    status: done === total ? "completed" : "active",
    tiles_open: done,
    guessed_correctly: false,
    revealed: done === total,
    tiles: [],
    chapters: Array.from({ length: total }, (_, i) => ({
      chapter_id: `${id}${i + 1}`,
      order_index: i + 1,
      type: "tactic",
      is_final: i === total - 1,
      completed: i < done,
    })),
    next_chapter_id: locked || done === total ? null : `${id}${done + 1}`,
    can_guess: false,
    guesses_left: 1,
    tiles_until_next_guess: 0,
    painting: { id: `p-${id}`, width: 100, height: 100 },
    decorations: [],
    ...overrides,
  };
}

function journey(sections: JourneySection[], focus: string): Journey {
  return { sections, focus_section_id: focus, urls_expire_at: "", player: { coins: 0, clean_streak: 0 } };
}

const twoSections = [section("a", 4, 2), section("b", 9, 0, { status: "locked" })];

describe("buildMapRows", () => {
  const { rows, headerIndices } = buildMapRows(twoSections);

  it("lists each section's band, then its steps in order", () => {
    expect(rows.map((row) => row.key)).toEqual([
      "a", "a1", "a2", "a3", "a4",
      "b", "b1", "b2", "b3", "b4", "b5", "b6", "b7", "b8", "b9",
    ]);
    expect(headerIndices).toEqual([0, 5]);
  });

  it("places every row right after the one before", () => {
    let offset = 0;
    for (const row of rows) {
      expect(row.offset).toBe(offset);
      offset += row.height;
    }
    expect(offset).toBe(2 * HEADER_HEIGHT + 11 * STEP_HEIGHT + 2 * FINAL_HEIGHT);
  });

  it("is empty without sections", () => {
    expect(buildMapRows([])).toEqual({ rows: [], headerIndices: [] });
  });
});

describe("currentChapterId", () => {
  it("is the next step of the section being played", () => {
    expect(currentChapterId(journey(twoSections, "a"))).toBe("a3");
  });

  it("follows the focus past a section guessed early", () => {
    const guessed = section("a", 4, 2, { status: "completed", guessed_correctly: true, revealed: true });
    expect(currentChapterId(journey([guessed, section("b", 9, 0)], "b"))).toBe("b1");
  });

  it("goes back to the steps left open once every section is finished", () => {
    const guessed = section("a", 4, 2, { status: "completed", guessed_correctly: true, revealed: true });
    expect(currentChapterId(journey([guessed, section("b", 4, 4)], "b"))).toBe("a3");
  });

  it("is null when every step is solved", () => {
    expect(currentChapterId(journey([section("a", 4, 4)], "a"))).toBeNull();
  });
});

describe("stepState", () => {
  it("tells solved, current and locked steps apart", () => {
    const a = twoSections[0]!;
    expect(a.chapters.map((chapter) => stepState(chapter, a, "a3"))).toEqual(["completed", "completed", "current", "locked"]);
  });

  it("keeps a guessed painting's next step open while the map points elsewhere", () => {
    const a = twoSections[0]!;
    expect(a.chapters.map((chapter) => stepState(chapter, a, "b1"))).toEqual(["completed", "completed", "open", "locked"]);
  });

  it("locks every step of a locked section", () => {
    const b = twoSections[1]!;
    expect(new Set(b.chapters.map((chapter) => stepState(chapter, b, "a3")))).toEqual(new Set(["locked"]));
  });
});

describe("scroll position", () => {
  const map = buildMapRows(twoSections);
  const secondBand = map.rows[5]!.offset;

  it("finds the section whose band is at the top", () => {
    expect(sectionIndexAt(map, -50)).toBe(0); // overscroll
    expect(sectionIndexAt(map, secondBand - 1)).toBe(0);
    expect(sectionIndexAt(map, secondBand)).toBe(1);
    expect(sectionIndexAt(map, 99_999)).toBe(1);
  });

  it("says where an off-screen step is", () => {
    const step = map.rows[3]!;
    const middle = step.offset + STEP_HEIGHT / 2;
    expect(stepDirection(step, 0, 700)).toBeNull();
    expect(stepDirection(step, middle - HEADER_HEIGHT + 1, 700)).toBe("up"); // under the sticky band
    expect(stepDirection(step, middle - 701, 700)).toBe("down");
  });
});

/** Sections from 2×2 to 6×6. */
const stepCounts = [4, 6, 9, 12, 16, 20, 25, 30, 36];
const widths = [320, 402, 440, 820];

describe("stepCenterX", () => {
  it("draws an even S: left, back through the middle, right", () => {
    const x = Array.from({ length: 9 }, (_, i) => stepCenterX(i, 9, 400) - 200);
    expect(x[0]).toBeCloseTo(0);
    expect(x[2]).toBeCloseTo(-64);
    expect(x[4]).toBeCloseTo(0);
    expect(x[6]).toBeCloseTo(64);
    expect(x[1]).toBeCloseTo(x[3]!);
    expect(x[5]).toBeCloseTo(-x[1]!);
  });

  it.each(stepCounts)("starts and ends %d steps in the middle, every step on the screen", (steps) => {
    for (const width of widths) {
      expect(stepCenterX(0, steps, width)).toBeCloseTo(width / 2);
      expect(stepCenterX(steps - 1, steps, width)).toBeCloseTo(width / 2);
      for (let i = 0; i < steps; i++) {
        const x = stepCenterX(i, steps, width);
        expect(x - STEP_SIZE / 2).toBeGreaterThan(16);
        expect(x + STEP_SIZE / 2).toBeLessThan(width - 16);
      }
    }
  });
});

describe("sidePlaces", () => {
  it("gives every bend one place, on alternating sides", () => {
    expect(sidePlaces(9, 402).map((place) => place.side)).toEqual(["right", "left"]);
    expect(sidePlaces(16, 402).map((place) => place.side)).toEqual(["right", "left", "right", "left"]);
  });

  it.each(stepCounts)("keeps places of %d steps clear of the buttons, the edges and the rows below", (steps) => {
    for (const width of widths) {
      for (const { size, left, top, stepIndex } of sidePlaces(steps, width)) {
        const placeTop = stepIndex * STEP_HEIGHT + top;
        expect(size).toBeGreaterThanOrEqual(120);
        expect(left).toBeGreaterThan(0);
        expect(left + size).toBeLessThan(width);
        expect(placeTop).toBeGreaterThanOrEqual(0);
        // A later row would paint over anything hanging out of this one.
        const rowHeight = stepIndex === steps - 1 ? FINAL_HEIGHT : STEP_HEIGHT;
        expect(top + size).toBeLessThanOrEqual(rowHeight);

        for (let i = 0; i < steps; i++) {
          const isFinal = i === steps - 1;
          const half = (isFinal ? FINAL_SIZE : STEP_SIZE) / 2;
          const x = stepCenterX(i, steps, width);
          const y = i * STEP_HEIGHT + (isFinal ? 56 : STEP_HEIGHT / 2);
          const apart =
            x + half <= left || x - half >= left + size || y + half <= placeTop || y - half >= placeTop + size;
          expect(apart).toBe(true);
        }
      }
    }
  });
});
