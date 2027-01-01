import { describe, expect, it } from "@jest/globals";

import type { JourneySection } from "@/api/types";
import { basicsSection, FINISHED_BASICS } from "@/features/basics/basics-section";
import { galleryItems, paintingCounts, solvedCount } from "@/features/gallery/gallery-items";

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

describe("the painting of Learn the Basics", () => {
  const ids = (list: JourneySection[], filter: "all" | "unlocked" | "locked") =>
    galleryItems(list, filter).map(({ section: { section_id }, number }) => [section_id, number]);

  it("hangs first, without a number, once the lessons are finished", () => {
    const finished = [FINISHED_BASICS, ...sections];
    expect(ids(finished, "all")).toEqual([["basics", null], ["a", 1], ["b", 2], ["c", 3], ["d", 4]]);
    expect(ids(finished, "unlocked")).toEqual([["basics", null], ["a", 1], ["c", 3]]);
    expect(ids(finished, "locked")).toEqual([["b", 2], ["d", 4]]);
  });

  it("is nowhere before that, not even locked", () => {
    const learning = [basicsSection(FINISHED_BASICS.chapters.slice(0, 23).map((chapter) => chapter.chapter_id)), ...sections];
    for (const filter of ["all", "unlocked", "locked"] as const) expect(ids(learning, filter)).toEqual(ids(sections, filter));
  });

  it("is in neither number of the count", () => {
    expect(paintingCounts([FINISHED_BASICS, ...sections])).toEqual(paintingCounts(sections));
  });
});

describe("counts", () => {
  it("counts revealed paintings", () => {
    expect(paintingCounts(sections)).toEqual({ unlocked: 2, total: 4 });
    expect(paintingCounts([])).toEqual({ unlocked: 0, total: 0 });
  });

  it("counts solved steps of a section", () => {
    expect(solvedCount(section("x", false, [true, true, false, true, false]))).toBe(3);
  });
});
