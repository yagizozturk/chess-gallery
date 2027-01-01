import { describe, expect, it } from "@jest/globals";

import { basicsSection, FINISHED_BASICS, isBasics, withBasics } from "@/features/basics/basics-section";
import { LESSONS } from "@/features/basics/lessons";
import { announcesGuess } from "@/features/map/guess-notice";
import { buildMapRows, currentChapterId, type StepRow, stepState } from "@/features/map/map-rows";
import { journey as played } from "@/features/offline/__tests__/fixtures";

// "Learn the Basics" as a section of the map (specs/038-learn-the-basics).

const ids = LESSONS.map(({ id }) => id);

describe("the section", () => {
  it("opens one tile with every lesson, each once, all 24 at the end", () => {
    const opened = ids.map((_, index) => {
      const [before, after] = [basicsSection(ids.slice(0, index)), basicsSection(ids.slice(0, index + 1))];
      const tiles = before.tiles.map((tile) => tile.tile_index);
      expect(after.tiles_open).toBe(index + 1);
      expect(after.next_chapter_id).toBe(ids[index + 1] ?? null);
      return after.tiles.map((tile) => tile.tile_index).filter((tile) => !tiles.includes(tile));
    });
    expect(opened.every((tiles) => tiles.length === 1)).toBe(true);
    expect(opened.flat().sort((a, b) => a - b)).toEqual(Array.from({ length: 24 }, (_, tile) => tile));
  });

  it("has a step per lesson, the last one final, and is done with the last", () => {
    const section = basicsSection(ids.slice(0, 5));
    expect(section.chapters.map((chapter) => chapter.chapter_id)).toEqual(ids);
    expect(section.chapters.filter((chapter) => chapter.completed)).toHaveLength(5);
    expect(section.chapters.map((chapter) => chapter.is_final).indexOf(true)).toBe(23);
    expect(section).toEqual(expect.objectContaining({ status: "active", revealed: false, grid_rows: 4, grid_cols: 6, total_tiles: 24 }));
    expect(FINISHED_BASICS).toEqual(expect.objectContaining({ status: "completed", revealed: true, tiles_open: 24 }));
  });

  it("has nothing to guess and no wheel, at any time", () => {
    for (let done = 0; done <= 24; done++) {
      const section = basicsSection(ids.slice(0, done));
      expect(section.can_guess).toBe(false);
      expect(announcesGuess(section)).toBe(false);
      expect(section.wheels).toBeUndefined();
    }
  });

  it("gives every piece a bend of the route: four steps each", () => {
    const rows = buildMapRows([basicsSection([])], 402).filter((row): row is StepRow => row.type === "step");
    expect(rows).toHaveLength(24);
    expect(rows[0]!.key).toBe("king-4");
    expect(rows[23]!.key).toBe("rook-1");
  });
});

describe("the map while the lessons go on", () => {
  const journey = played();
  const learning = withBasics(journey, { kind: "active", done: ["rook-1"] });

  it("has them first, points to the next one and locks everything behind them", () => {
    expect(learning.sections.map(isBasics)).toEqual([true, false, false, false]);
    expect(currentChapterId(learning)).toBe("rook-2");
    const [, ...others] = learning.sections;
    for (const section of others) {
      expect(section.status).toBe("locked");
      expect(section.can_guess).toBe(false);
      for (const chapter of section.chapters) expect(["locked", "completed"]).toContain(stepState(chapter, section, currentChapterId(learning)));
    }
  });

  it("changes nothing else of the journey", () => {
    expect(learning.player).toBe(journey.player);
    expect(learning.sections.slice(1).map((section) => section.section_id)).toEqual(journey.sections.map((section) => section.section_id));
    expect(journey).toEqual(played());
  });
});

describe("the map after them", () => {
  it("finished: they stay, and the first section goes on as the server says", () => {
    const journey = played();
    const after = withBasics(journey, { kind: "finished" });
    expect(after.sections).toEqual([FINISHED_BASICS, ...journey.sections]);
    expect(currentChapterId(after)).toBe(currentChapterId(journey));
  });

  it.each(["skipped", "none", "loading"] as const)("%s: the journey as it is", (kind) => {
    const journey = played();
    expect(withBasics(journey, { kind })).toBe(journey);
  });
});
