import { describe, expect, it } from "@jest/globals";

import { FULL_SHAPE, shapeRows } from "@/features/map/figure-shape";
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
  // A painter at his easel: the top right corner empty. A lamp: drawn in the middle only.
  const CORNER = "1100/1100/1111/1111";
  const LAMP = "0110/0110/1111/0110";

  it("keeps the figure's drawn part clear of the screen's edges, the steps and the dots", () => {
    for (const width of [375, 390, 430]) {
      for (const steps of [9, 12, 16]) {
        for (const aspect of [0.5, 1, 1.3, 2]) {
          for (const shape of [null, CORNER, LAMP]) {
            const rows = shapeRows(shape);
            for (let bend = 0; bend < sidePlaces(steps, width).length; bend++) {
              const box = figureBox(steps, width, bend, aspect, shape)!;
              expect(box).not.toBeNull();
              expect(Math.max(box.width, box.height)).toBeLessThanOrEqual(MAX_FIGURE);
              expect(box.height / box.width).toBeCloseTo(aspect, 1);
              expect(box.left).toBeGreaterThanOrEqual(0);
              expect(box.left + box.width).toBeLessThanOrEqual(width);
              // Drawn by the lowest row it reaches, inside the section's steps.
              expect(box.top + box.height).toBeGreaterThan(0);
              expect(box.top + box.height).toBeLessThanOrEqual(rowHeight(box.slot));
              const top = slotTop(box.slot) + box.top;
              expect(top).toBeGreaterThanOrEqual(0);
              const route: { left: number; right: number; top: number; bottom: number }[] = [];
              for (let slot = 1; slot < steps; slot++) {
                const x = stepCenterX(slot, steps, width);
                const y = slotTop(slot) + STEP_HEIGHT / 2;
                route.push({ left: x - STEP_SIZE / 2, right: x + STEP_SIZE / 2, top: y - STEP_SIZE / 2, bottom: y + STEP_SIZE / 2 });
              }
              for (let slot = 0; slot < steps; slot++) {
                for (const dot of pathDots(slot, steps, width)) {
                  const y = slotTop(slot) + dot.y;
                  route.push({ left: dot.x - PATH_DOT / 2, right: dot.x + PATH_DOT / 2, top: y - PATH_DOT / 2, bottom: y + PATH_DOT / 2 });
                }
              }
              rows.forEach((row, r) => {
                if (!row) return;
                const left = box.left + row.from * box.width;
                const right = box.left + row.to * box.width;
                const rowTop = top + (r * box.height) / rows.length;
                const rowBottom = top + ((r + 1) * box.height) / rows.length;
                expect(left).toBeGreaterThanOrEqual(FIGURE_EDGE - 0.5);
                expect(right).toBeLessThanOrEqual(width - FIGURE_EDGE + 0.5);
                for (const part of route) {
                  const apart =
                    right + FIGURE_GAP <= part.left + 0.5 ||
                    left >= part.right + FIGURE_GAP - 0.5 ||
                    rowBottom + FIGURE_GAP <= part.top + 0.5 ||
                    rowTop >= part.bottom + FIGURE_GAP - 0.5;
                  expect(apart).toBe(true);
                }
              });
            }
          }
        }
      }
    }
  });

  it("never meets the figure two bends away, on the same side", () => {
    for (const steps of [9, 12, 16]) {
      const boxes = sidePlaces(steps, 390).map((_, bend) => {
        const box = figureBox(steps, 390, bend, 1, CORNER)!;
        return { top: slotTop(box.slot) + box.top, bottom: slotTop(box.slot) + box.top + box.height };
      });
      for (let bend = 2; bend < boxes.length; bend++) expect(boxes[bend]!.top).toBeGreaterThanOrEqual(boxes[bend - 2]!.bottom);
    }
  });

  it("lets a figure's empty corner reach in beside the steps, so it grows", () => {
    // The left hollows are the narrow ones: a full square fits much smaller there.
    const bend = 1;
    expect(sidePlaces(16, 390)[bend]!.side).toBe("left");
    const full = figureBox(16, 390, bend, 1)!;
    const corner = figureBox(16, 390, bend, 1, CORNER)!;
    expect(full.width).toBeLessThan(160);
    expect(corner.width).toBeGreaterThanOrEqual(200);
  });

  it("stands on the bend's own side, a wide figure large", () => {
    sidePlaces(12, 390).forEach((place, bend) => {
      const box = figureBox(12, 390, bend, 0.5)!;
      expect(box.side).toBe(place.side);
      expect(box.width).toBeGreaterThanOrEqual(200);
      const middle = box.left + box.width / 2;
      expect(place.side === "left" ? middle < 195 : middle > 195).toBe(true);
    });
  });
});

describe("shapeRows", () => {
  it("reads the drawn part of each row", () => {
    expect(shapeRows("0110/0000/1001")).toEqual([{ from: 0.25, to: 0.75 }, null, { from: 0, to: 1 }]);
  });

  it("takes the whole box without a shape, or with one that does not read", () => {
    for (const shape of [null, undefined, "", "012", "01/1", "00/00"]) expect(shapeRows(shape)).toBe(FULL_SHAPE);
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

  it("keeps the stars in a figure's empty corner", () => {
    const { kind: _, ...star } = wallPieces(390)[0]!;
    // The star in the box's top right quarter, the figure drawn only on its left half.
    const box = { width: 200, height: 200, left: star.left - 150, top: star.top - 50 };
    expect(wallAroundFigure(box, 0, 390)).toContainEqual(star);
    expect(wallAroundFigure(box, 0, 390, "10/10")).not.toContainEqual(star);
  });
});
