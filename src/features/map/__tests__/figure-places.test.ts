import { describe, expect, it } from "@jest/globals";

import type { FigureSide } from "@/api/types";
import { figureCount, fitsSide, type FreeHollow, placeFigures, seededRandom } from "@/features/map/figure-places";

/** Free hollows as on the map: the first on the right, the next on the left… */
const allFree = (bends: number): FreeHollow[] => Array.from({ length: bends }, (_, bend) => (bend % 2 === 0 ? "right" : "left"));
const anySide = (figures: number): FigureSide[] => Array.from({ length: figures }, () => "any");

describe("figureCount", () => {
  it("gives one figure, two from 15 steps", () => {
    expect(figureCount(9)).toBe(1);
    expect(figureCount(10)).toBe(1);
    expect(figureCount(14)).toBe(1);
    expect(figureCount(15)).toBe(2);
    expect(figureCount(25)).toBe(2);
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
  it("puts one figure in a 10-step section", () => {
    const placed = placeFigures(10, allFree(4), anySide(2), seededRandom("a"));
    expect(placed.size).toBe(1);
  });

  it("puts two different figures in a 16-step section, not in neighbouring bends", () => {
    for (const seed of ["a", "b", "c", "d", "e", "f"]) {
      const placed = placeFigures(16, allFree(7), anySide(2), seededRandom(seed));
      const [first, second] = [...placed.keys()].sort((x, y) => x - y);
      expect(placed.size).toBe(2);
      expect(second! - first!).toBeGreaterThanOrEqual(2);
      expect(new Set(placed.values()).size).toBe(2);
    }
  });

  it("keeps out of the bends taken by a decoration or too small", () => {
    const free: FreeHollow[] = [null, "left", null, null];
    expect([...placeFigures(10, free, anySide(2), seededRandom("x")).keys()]).toEqual([1]);
  });

  it("takes neighbouring bends when nothing else is left", () => {
    expect([...placeFigures(16, ["right", "left", null], anySide(2), seededRandom("x")).keys()].sort()).toEqual([0, 1]);
  });

  it("places nothing without figures or free bends", () => {
    expect(placeFigures(16, allFree(7), [], seededRandom("x")).size).toBe(0);
    expect(placeFigures(16, [null, null], anySide(2), seededRandom("x")).size).toBe(0);
  });

  it("puts a figure only in a hollow on its side", () => {
    const figures: FigureSide[] = ["right", "left", "any", "right"];
    for (const seed of ["a", "b", "c", "d", "e", "f", "g", "h"]) {
      const free = allFree(7);
      for (const [bend, figure] of placeFigures(16, free, figures, seededRandom(seed))) {
        expect(fitsSide(figures[figure], free[bend]!)).toBe(true);
      }
    }
  });

  it("leaves a hollow empty when no figure is drawn for its side", () => {
    for (const seed of ["a", "b", "c", "d"]) {
      const placed = placeFigures(16, allFree(7), ["left", "left"], seededRandom(seed));
      expect(placed.size).toBe(2);
      for (const bend of placed.keys()) expect(bend % 2).toBe(1);
    }
    expect(placeFigures(10, ["right", null, "right", null], ["left"], seededRandom("x")).size).toBe(0);
  });

  it("gives two hollows the same figure only when it is the one that fits", () => {
    const placed = placeFigures(16, ["right", null, "right"], ["right", "left"], seededRandom("x"));
    expect([...placed.values()]).toEqual([0, 0]);
  });

  it("is the same for the same seed", () => {
    const a = placeFigures(16, allFree(7), ["right", "left", "any"], seededRandom("section-1:42"));
    const b = placeFigures(16, allFree(7), ["right", "left", "any"], seededRandom("section-1:42"));
    expect([...a]).toEqual([...b]);
  });
});
