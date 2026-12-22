import { describe, expect, it } from "@jest/globals";

import type { FigureSide } from "@/api/types";
import { FIGURE_SHARE, fitsSide, type FreeHollow, pictureCount, placeFigures, seededRandom } from "@/features/map/figure-places";

/** Free hollows as on the map: the first on the right, the next on the left… */
const allFree = (bends: number): FreeHollow[] => Array.from({ length: bends }, (_, bend) => (bend % 2 === 0 ? "right" : "left"));
const anySide = (figures: number): FigureSide[] => Array.from({ length: figures }, () => "any");
const SEEDS = Array.from({ length: 40 }, (_, i) => `seed-${i}`);

describe("pictureCount", () => {
  it("is FIGURE_SHARE of the hollows, the fraction rounded up or down", () => {
    for (const seed of SEEDS) {
      const random = seededRandom(seed);
      expect([2, 3]).toContain(pictureCount(4, random)); // 2.6
      expect([3, 4]).toContain(pictureCount(5, random)); // 3.25
      expect([4, 5]).toContain(pictureCount(7, random)); // 4.55
      expect(pictureCount(0, random)).toBe(0);
    }
  });

  it("comes out at FIGURE_SHARE over a long map", () => {
    const random = seededRandom("map");
    let pictures = 0;
    for (let i = 0; i < 2000; i++) pictures += pictureCount(5, random);
    expect(pictures / (2000 * 5)).toBeCloseTo(FIGURE_SHARE, 1);
  });
});

describe("fitsSide", () => {
  it("lets a figure stand on its own side, and a mixed or older one on either", () => {
    expect(fitsSide("right", "right")).toBe(true);
    expect(fitsSide("right", "left")).toBe(false);
    expect(fitsSide("left", "left")).toBe(true);
    expect(fitsSide("left", "right")).toBe(false);
    expect(fitsSide("any", "left")).toBe(true);
    expect(fitsSide(undefined, "right")).toBe(true);
  });
});

describe("placeFigures", () => {
  it("fills about FIGURE_SHARE of the hollows", () => {
    for (const seed of SEEDS) {
      expect([2, 3]).toContain(placeFigures(allFree(4), 0, anySide(9), seededRandom(seed)).size);
      expect([4, 5]).toContain(placeFigures(allFree(7), 0, anySide(9), seededRandom(seed)).size);
    }
  });

  it("counts the decorations among the pictures", () => {
    for (const seed of SEEDS) {
      // 7 hollows, 3 decorated: 4 or 5 pictures, so 1 or 2 figures.
      const free: FreeHollow[] = [null, "left", null, "left", null, "left", "right"];
      expect([1, 2]).toContain(placeFigures(free, 3, anySide(9), seededRandom(seed)).size);
    }
    expect(placeFigures([null, null, null, "left"], 3, anySide(9), seededRandom("x")).size).toBe(0);
  });

  it("keeps out of the bends taken by a decoration or too small", () => {
    for (const seed of SEEDS) {
      const free: FreeHollow[] = [null, "left", null, "left", null];
      for (const bend of placeFigures(free, 0, anySide(9), seededRandom(seed)).keys()) expect([1, 3]).toContain(bend);
    }
  });

  it("gives every hollow a different figure while there are enough", () => {
    for (const seed of SEEDS) {
      const placed = placeFigures(allFree(7), 0, anySide(9), seededRandom(seed));
      expect(new Set(placed.values()).size).toBe(placed.size);
    }
  });

  it("places nothing without figures or free bends", () => {
    expect(placeFigures(allFree(7), 0, [], seededRandom("x")).size).toBe(0);
    expect(placeFigures([null, null], 0, anySide(2), seededRandom("x")).size).toBe(0);
  });

  it("puts a figure only in a hollow on its side", () => {
    const figures: FigureSide[] = ["right", "left", "any", "right"];
    for (const seed of SEEDS) {
      const free = allFree(7);
      for (const [bend, figure] of placeFigures(free, 0, figures, seededRandom(seed))) {
        expect(fitsSide(figures[figure], free[bend]!)).toBe(true);
      }
    }
  });

  it("leaves a hollow empty when no figure is drawn for its side", () => {
    for (const seed of SEEDS) {
      const placed = placeFigures(allFree(7), 0, ["left", "left"], seededRandom(seed));
      expect(placed.size).toBeGreaterThan(0);
      for (const bend of placed.keys()) expect(bend % 2).toBe(1);
    }
    expect(placeFigures(["right", null, "right", null], 0, ["left"], seededRandom("x")).size).toBe(0);
  });

  it("gives two hollows the same figure only when it is the one that fits", () => {
    for (const seed of SEEDS) {
      const placed = placeFigures(["right", null, "right"], 0, ["right", "left"], seededRandom(seed));
      for (const figure of placed.values()) expect(figure).toBe(0);
    }
  });

  it("is the same for the same seed", () => {
    const a = placeFigures(allFree(7), 0, ["right", "left", "any"], seededRandom("section-1:42"));
    const b = placeFigures(allFree(7), 0, ["right", "left", "any"], seededRandom("section-1:42"));
    expect([...a]).toEqual([...b]);
  });
});
