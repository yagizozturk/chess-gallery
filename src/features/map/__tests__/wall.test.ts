import { describe, expect, it } from "@jest/globals";

import { figureBox, wallAroundFigure } from "@/features/map/figures";
import {
  FIGURE_EDGE,
  FIGURE_GAP,
  FINAL_HEIGHT,
  MAX_FIGURE,
  PATH_DOT,
  pathDots,
  sidePlaces,
  STEP_HEIGHT,
  STEP_SIZE,
  stepCenterX,
} from "@/features/map/map-rows";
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
  const slotTop = (slot: number) => (slot === 0 ? 0 : FINAL_HEIGHT + (slot - 1) * STEP_HEIGHT);
  const rowHeight = (slot: number) => (slot === 0 ? FINAL_HEIGHT : STEP_HEIGHT);

  it("keeps clear of the screen's edges, the steps and the dots, in the figure's own shape", () => {
    for (const width of [375, 390, 430]) {
      for (const steps of [9, 12, 16]) {
        for (const aspect of [0.5, 1, 1.3, 2]) {
          for (let bend = 0; bend < sidePlaces(steps, width).length; bend++) {
            const box = figureBox(steps, width, bend, aspect)!;
            expect(box).not.toBeNull();
            expect(Math.max(box.width, box.height)).toBeLessThanOrEqual(MAX_FIGURE);
            expect(box.height / box.width).toBeCloseTo(aspect, 1);
            expect(box.left).toBeGreaterThanOrEqual(FIGURE_EDGE);
            expect(box.left + box.width).toBeLessThanOrEqual(width - FIGURE_EDGE);
            // Drawn by the lowest row it reaches.
            expect(box.top + box.height).toBeGreaterThan(0);
            expect(box.top + box.height).toBeLessThanOrEqual(rowHeight(box.slot));
            const top = slotTop(box.slot) + box.top;
            for (let slot = 1; slot < steps; slot++) {
              const x = stepCenterX(slot, steps, width);
              const y = slotTop(slot) + STEP_HEIGHT / 2;
              const apart =
                box.left + box.width + FIGURE_GAP <= x - STEP_SIZE / 2 ||
                box.left >= x + STEP_SIZE / 2 + FIGURE_GAP ||
                top + box.height + FIGURE_GAP <= y - STEP_SIZE / 2 ||
                top >= y + STEP_SIZE / 2 + FIGURE_GAP;
              expect(apart).toBe(true);
            }
            for (let slot = 0; slot < steps; slot++) {
              for (const dot of pathDots(slot, steps, width)) {
                const y = slotTop(slot) + dot.y;
                const apart =
                  box.left + box.width + FIGURE_GAP <= dot.x - PATH_DOT / 2 ||
                  box.left >= dot.x + PATH_DOT / 2 + FIGURE_GAP ||
                  top + box.height + FIGURE_GAP <= y - PATH_DOT / 2 ||
                  top >= y + PATH_DOT / 2 + FIGURE_GAP;
                expect(apart).toBe(true);
              }
            }
          }
        }
      }
    }
  });

  it("stands on the bend's own side, a wide figure at full size", () => {
    sidePlaces(12, 390).forEach((place, bend) => {
      const box = figureBox(12, 390, bend, 0.5)!;
      expect(box.side).toBe(place.side);
      expect(box.width).toBe(MAX_FIGURE);
      const middle = box.left + box.width / 2;
      expect(place.side === "left" ? middle < 195 : middle > 195).toBe(true);
    });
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
