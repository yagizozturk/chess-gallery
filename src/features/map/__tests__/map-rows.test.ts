import { describe, expect, it } from "@jest/globals";

import type { Journey, JourneySection } from "@/api/types";
import {
  buildMapRows,
  cardSectionAt,
  currentChapterId,
  FINAL_CANVAS,
  FINAL_CENTER,
  FINAL_HEIGHT,
  focusOffset,
  rowIndexAt,
  DIVIDER_HEIGHT,
  SECTION_SLACK,
  sectionAt,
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
    painting: { id: `p-${id}`, width: 100, height: 100 },
    decorations: [],
    gate: null,
    name: null,
    ...overrides,
  };
}

function journey(sections: JourneySection[], focus: string): Journey {
  return { sections, focus_section_id: focus, urls_expire_at: "", player: { coins: 0, clean_streak: 0, day_streak: 0 }, figures: [] };
}

const twoSections = [section("a", 4, 2), section("b", 9, 0, { status: "locked" })];

describe("buildMapRows", () => {
  const withGate = [section("a", 4, 2, { gate: { kind: "image", path: "a/gate.png", aspect: 0.5 } }), twoSections[1]!];
  const rows = buildMapRows(withGate, 400);

  it("lists the last section first, each from its final step down to its first, then its gate if any and the line where it starts", () => {
    expect(rows.map((row) => row.key)).toEqual([
      "b9", "b8", "b7", "b6", "b5", "b4", "b3", "b2", "b1", "b:divider",
      "a4", "a3", "a2", "a1", "a:gate", "a:divider",
    ]);
    expect(rows.map((row) => row.type).filter((type) => type !== "step")).toEqual(["divider", "gate", "divider"]);
  });

  it("numbers slots from the top of each section", () => {
    const a = rows.filter((row) => row.type === "step" && row.sectionIndex === 0);
    expect(a.map((row) => (row.type === "step" ? [row.slot, row.stepIndex] : null))).toEqual([[0, 3], [1, 2], [2, 1], [3, 0]]);
  });

  it("places every row right after the one before; a gate is as tall as its proportions on this width", () => {
    let offset = 0;
    for (const row of rows) {
      expect(row.offset).toBe(offset);
      offset += row.height;
    }
    expect(offset).toBe(11 * STEP_HEIGHT + 2 * FINAL_HEIGHT + 2 * DIVIDER_HEIGHT + 200);
  });

  it("is empty without sections", () => {
    expect(buildMapRows([], 400)).toEqual([]);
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
  const rows = buildMapRows(twoSections, 400);
  const firstOfA = rows.findIndex((row) => row.key === "a4");

  it("finds the row at a point of the list", () => {
    expect(rowIndexAt(rows, -50)).toBe(0); // overscroll
    expect(rowIndexAt(rows, rows[firstOfA]!.offset - 1)).toBe(firstOfA - 1);
    expect(rowIndexAt(rows, rows[firstOfA]!.offset)).toBe(firstOfA);
    expect(rowIndexAt(rows, 99_999)).toBe(rows.length - 1);
  });

  it("takes the section in the middle of the screen for the band", () => {
    const boundary = rows[firstOfA]!.offset;
    expect(sectionAt(rows, 0, 700)).toBe(1);
    expect(sectionAt(rows, boundary - 351, 700)).toBe(1);
    expect(sectionAt(rows, boundary - 350, 700)).toBe(0);
    expect(sectionAt([], 0, 700)).toBe(0);
  });

  it("keeps the card's section until the middle of the screen is well inside the next one", () => {
    const border = rows[firstOfA]!.offset - 350;
    // Back and forth around the border: whichever it shows stays.
    for (const y of [border, border - 20, border + 20, border - 5, border + SECTION_SLACK - 1]) {
      expect(cardSectionAt(rows, 1, y, 700)).toBe(1);
    }
    expect(cardSectionAt(rows, 1, border + SECTION_SLACK, 700)).toBe(0);
    expect(cardSectionAt(rows, 0, border - 20, 700)).toBe(0);
    expect(cardSectionAt(rows, 0, border - SECTION_SLACK - 1, 700)).toBe(1);
  });

  it("says where an off-screen step is", () => {
    const step = rows[3]!;
    const middle = step.offset + step.centerY;
    expect(stepDirection(step, 0, 700)).toBeNull();
    expect(stepDirection(step, middle + 1, 700)).toBe("up");
    expect(stepDirection(step, middle - 701, 700)).toBe("down");
  });

  it("puts a step in the middle of the screen, within the list's ends", () => {
    const tall = buildMapRows([section("c", 36, 0), section("d", 36, 0)], 400);
    const footer = 48;
    const end = tall[tall.length - 1]!.offset + tall[tall.length - 1]!.height + footer;
    const middleStep = tall[Math.floor(tall.length / 2)]!;
    expect(focusOffset(tall, middleStep, 700, 0.5, footer)).toBe(middleStep.offset + middleStep.centerY - 350);
    // The top of the journey: the list cannot go above its start.
    expect(focusOffset(tall, tall[0]!, 700, 0.5, footer)).toBe(0);
    // The first step of all, at the bottom: the list stops at its end.
    expect(focusOffset(tall, tall[tall.length - 1]!, 700, 0.5, footer)).toBe(end - 700);
    // A list shorter than the screen does not scroll.
    expect(focusOffset(rows, rows[0]!, 99_999, 0.5, footer)).toBe(0);
  });

  it("opens on a final step with its own section in the band, not the next one", () => {
    const gate = { kind: "image" as const, path: "b/gate.png", aspect: 1.2 };
    const map = buildMapRows([section("a", 9, 8), section("b", 9, 0, { status: "locked", gate })], 400);
    const final = map.find((row) => row.key === "a9")!;
    const offset = focusOffset(map, final, 600, 0.5, 48);
    expect(sectionAt(map, offset, 600)).toBe(0);
    // The top of the row it falls in would leave the next section in the middle.
    expect(sectionAt(map, map[rowIndexAt(map, offset)]!.offset, 600)).toBe(1);
  });
});

/** Sections from 2×2 to 6×6. */
const stepCounts = [4, 6, 9, 12, 16, 20, 25, 30, 36];
const widths = [320, 402, 440, 820];

describe("stepCenterX", () => {
  it("draws a gentle S like Duolingo's: four steps a bend, half a sine wave, left first", () => {
    const x = Array.from({ length: 9 }, (_, i) => stepCenterX(i, 9, 400) - 200);
    const half = 52 * Math.SQRT1_2;
    [0, -half, -52, -half, 0, half, 52, half, 0].forEach((expected, i) => expect(x[i]).toBeCloseTo(expected));
  });

  it("shares the steps evenly when they do not split into fours, the longer bends at the top", () => {
    // 12 steps: bends of 4, 4 and 3; 16: 4, 4, 4, 3.
    const middles = (steps: number) =>
      Array.from({ length: steps }, (_, i) => i).filter((i) => Math.abs(stepCenterX(i, steps, 400) - 200) < 0.001);
    expect(middles(12)).toEqual([0, 4, 8, 11]);
    expect(middles(16)).toEqual([0, 4, 8, 12, 15]);
  });

  it("leans no more than 64 pt on a wide screen", () => {
    const x = Array.from({ length: 9 }, (_, i) => Math.abs(stepCenterX(i, 9, 820) - 410));
    expect(Math.max(...x)).toBeCloseTo(64);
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

/** Middle of a slot's step, from the top of its section. */
function slotY(slot: number): number {
  return slot === 0 ? FINAL_CENTER : FINAL_HEIGHT + (slot - 1) * STEP_HEIGHT + STEP_HEIGHT / 2;
}

function slotTop(slot: number): number {
  return slot === 0 ? 0 : FINAL_HEIGHT + (slot - 1) * STEP_HEIGHT;
}

/** Half the size of a slot's step: the framed painting at the top, a button below it. */
function reach(slot: number): { x: number; y: number } {
  return slot === 0
    ? { x: FINAL_CANVAS.maxWidth / 2 + FINAL_CANVAS.frame, y: FINAL_CANVAS.maxHeight / 2 + FINAL_CANVAS.frame }
    : { x: STEP_SIZE / 2, y: STEP_SIZE / 2 };
}

describe("sidePlaces", () => {
  it("gives every bend one place, on alternating sides", () => {
    expect(sidePlaces(9, 402).map((place) => place.side)).toEqual(["right", "left"]);
    expect(sidePlaces(16, 402).map((place) => place.side)).toEqual(["right", "left", "right", "left"]);
  });

  it.each(stepCounts)("keeps places of %d steps clear of the steps and the edges, inside the section", (steps) => {
    for (const width of widths) {
      for (const { size, left, top, slot } of sidePlaces(steps, width)) {
        const placeTop = slotTop(slot) + top;
        expect(size).toBeGreaterThanOrEqual(120);
        expect(left).toBeGreaterThan(0);
        expect(left + size).toBeLessThan(width);
        expect(placeTop).toBeGreaterThanOrEqual(0);
        // Drawn by the lowest row it touches.
        expect(top + size).toBeLessThanOrEqual(slot === 0 ? FINAL_HEIGHT : STEP_HEIGHT);
        expect(placeTop + size).toBeGreaterThan(slotTop(slot));

        for (let i = 0; i < steps; i++) {
          const half = reach(i);
          const x = stepCenterX(i, steps, width);
          const y = slotY(i);
          const apart = x + half.x <= left || x - half.x >= left + size || y + half.y <= placeTop || y - half.y >= placeTop + size;
          expect(apart).toBe(true);
        }
      }
    }
  });
});
