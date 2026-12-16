import { describe, expect, it } from "@jest/globals";

import { figureBox, FIGURE_EDGE, FIGURE_SCALE, wallAroundFigure } from "@/features/map/figures";
import { sidePlaces } from "@/features/map/map-rows";
import { WALL_TILE, wallPieces, wallPiecesIn } from "@/features/map/wall";

describe("wallPiecesIn", () => {
  it("finds the whole pieces a box touches, in every repeat of the tile", () => {
    const pieces = wallPieces(390);
    const brick = pieces.find((piece) => piece.kind === "brick")!;
    const box = { left: brick.left + 5, top: brick.top + 2 * WALL_TILE + 5, width: 4, height: 4 };
    expect(wallPiecesIn(390, box)).toEqual([{ ...brick, top: brick.top + 2 * WALL_TILE }]);
  });

  it("finds nothing in an empty stretch of wall", () => {
    expect(wallPiecesIn(390, { left: 160, top: 0, width: 70, height: WALL_TILE * 3 })).toEqual([]);
  });
});

describe("figureBox", () => {
  it("is smaller than its place, near the screen's edge, level with the place's middle", () => {
    for (const place of sidePlaces(9, 390)) {
      const box = figureBox(place, 390);
      expect(box.size).toBe(Math.round(place.size * FIGURE_SCALE));
      expect(place.side === "left" ? box.left : 390 - box.left - box.size).toBe(FIGURE_EDGE);
      expect(box.top + box.size / 2).toBeCloseTo(place.top + place.size / 2);
    }
  });
});

describe("wallAroundFigure", () => {
  it("gives the pieces near a figure from the top of its row", () => {
    const brick = wallPieces(390).find((piece) => piece.kind === "brick")!;
    const rowOffset = WALL_TILE + 100;
    const box = { size: 100, left: brick.left, top: brick.top + WALL_TILE - rowOffset - 50 };
    expect(wallAroundFigure(box, rowOffset, 390)).toContainEqual({
      left: brick.left,
      top: brick.top + WALL_TILE - rowOffset,
      width: brick.width,
      height: brick.height,
    });
  });
});
