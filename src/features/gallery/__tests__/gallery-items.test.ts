import { describe, expect, it } from "@jest/globals";

import type { JourneySection } from "@/api/types";
import { galleryItems, solvedCount, unlockedCount } from "@/features/gallery/gallery-items";

function section(id: string, revealed: boolean, completed: boolean[] = []): JourneySection {
  return {
    section_id: id,
    revealed,
    chapters: completed.map((done, index) => ({ chapter_id: `${id}-${index}`, order_index: index + 1, type: "tactic", is_final: false, completed: done })),
  } as unknown as JourneySection;
}

const sections = [section("a", true), section("b", false), section("c", true), section("d", false)];

describe("galleryItems", () => {
  it("keeps map order and numbers every painting by its place on the map", () => {
    expect(galleryItems(sections, "all").map((item) => [item.section.section_id, item.number])).toEqual([
      ["a", 1],
      ["b", 2],
      ["c", 3],
      ["d", 4],
    ]);
  });

  it("filters revealed and unrevealed paintings, keeping their map numbers", () => {
    expect(galleryItems(sections, "unlocked").map((item) => item.number)).toEqual([1, 3]);
    expect(galleryItems(sections, "locked").map((item) => item.number)).toEqual([2, 4]);
  });
});

describe("counts", () => {
  it("counts revealed paintings", () => {
    expect(unlockedCount(sections)).toBe(2);
    expect(unlockedCount([])).toBe(0);
  });

  it("counts solved steps of a section", () => {
    expect(solvedCount(section("x", false, [true, true, false, true, false]))).toBe(3);
  });
});
