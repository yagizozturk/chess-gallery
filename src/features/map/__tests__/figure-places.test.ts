import { describe, expect, it } from "@jest/globals";

import { figureCount, placeFigures, seededRandom } from "@/features/map/figure-places";

const allFree = (bends: number) => Array.from({ length: bends }, () => true);

describe("figureCount", () => {
  it("gives one figure, two from 15 steps", () => {
    expect(figureCount(9)).toBe(1);
    expect(figureCount(10)).toBe(1);
    expect(figureCount(14)).toBe(1);
    expect(figureCount(15)).toBe(2);
    expect(figureCount(25)).toBe(2);
  });
});

describe("placeFigures", () => {
  it("puts one figure in a 10-step section", () => {
    const placed = placeFigures(10, allFree(4), 2, seededRandom("a"));
    expect(placed.size).toBe(1);
  });

  it("puts two different figures in a 16-step section, not in neighbouring bends", () => {
    for (const seed of ["a", "b", "c", "d", "e", "f"]) {
      const placed = placeFigures(16, allFree(7), 2, seededRandom(seed));
      const [first, second] = [...placed.keys()].sort((x, y) => x - y);
      expect(placed.size).toBe(2);
      expect(second! - first!).toBeGreaterThanOrEqual(2);
      expect(new Set(placed.values()).size).toBe(2);
    }
  });

  it("keeps out of the bends taken by a decoration or too small", () => {
    const free = [false, true, false, false];
    expect([...placeFigures(10, free, 2, seededRandom("x")).keys()]).toEqual([1]);
  });

  it("takes neighbouring bends when nothing else is left", () => {
    expect([...placeFigures(16, [true, true, false], 2, seededRandom("x")).keys()].sort()).toEqual([0, 1]);
  });

  it("places nothing without figures or free bends", () => {
    expect(placeFigures(16, allFree(7), 0, seededRandom("x")).size).toBe(0);
    expect(placeFigures(16, [false, false], 2, seededRandom("x")).size).toBe(0);
  });

  it("is the same for the same seed", () => {
    const a = placeFigures(16, allFree(7), 3, seededRandom("section-1:42"));
    const b = placeFigures(16, allFree(7), 3, seededRandom("section-1:42"));
    expect([...a]).toEqual([...b]);
  });
});
