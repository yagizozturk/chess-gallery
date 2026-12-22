import { describe, expect, it } from "@jest/globals";

import { figureBox, FIGURE_EDGE, FIGURE_SCALE, wallAroundFigure } from "@/features/map/figures";
import { sidePlaces } from "@/features/map/map-rows";
import { WALL_TILE, wallPieces, wallPiecesIn } from "@/features/map/wall";

describe("wallPiecesIn", () => {
  it("finds the whole pieces a box touches, in every repeat of the tile", () => {
    const star = wallPieces(390)[0]!;
    const box = { left: star.left + 2, top: star.top + 2 * WALL_TILE + 2, width: 4, height: 4 };
    expect(wallPiecesIn(390, box)).toEqual([{ ...star, top: star.top + 2 * WALL_TILE }]);
  });

  it("has no bricks, only stars", () => {
    expect(wallPieces(390).every((piece) => piece.kind === "star")).toBe(true);
  });

  it("finds nothing in an empty stretch of wall", () => {
    expect(wallPiecesIn(390, { left: 160, top: 0, width: 70, height: WALL_TILE * 3 })).toEqual([]);
  });
});

describe("figureBox", () => {
  it("is as large as its place for a square figure, near the screen's edge, level with the place's middle", () => {
    for (const place of sidePlaces(9, 390)) {
      const box = figureBox(place, 390);
      expect(box.width).toBe(Math.round(place.size * FIGURE_SCALE));
      expect(box.height).toBe(box.width);
      expect(place.side === "left" ? box.left : 390 - box.left - box.width).toBe(FIGURE_EDGE);
      expect(box.top + box.height / 2).toBeCloseTo(place.top + place.size / 2);
    }
  });

  it("takes the figure's shape: its longer side as long as the place, still at the screen's edge", () => {
    for (const place of sidePlaces(12, 390)) {
      const size = Math.round(place.size * FIGURE_SCALE);
      const wide = figureBox(place, 390, 0.5);
      expect([wide.width, wide.height]).toEqual([size, Math.round(size * 0.5)]);
      const tall = figureBox(place, 390, 2);
      expect([tall.width, tall.height]).toEqual([Math.round(size / 2), size]);
      for (const box of [wide, tall]) {
        expect(place.side === "left" ? box.left : 390 - box.left - box.width).toBe(FIGURE_EDGE);
        expect(box.top + box.height / 2).toBeCloseTo(place.top + place.size / 2);
      }
    }
  });
});

describe("wallAroundFigure", () => {
  it("gives the pieces near a figure from the top of its row", () => {
    const star = wallPieces(390)[0]!;
    const rowOffset = WALL_TILE + 100;
    const box = { width: 100, height: 100, left: star.left, top: star.top + WALL_TILE - rowOffset - 50 };
    expect(wallAroundFigure(box, rowOffset, 390)).toContainEqual({
      left: star.left,
      top: star.top + WALL_TILE - rowOffset,
      width: star.width,
      height: star.height,
    });
  });
});
