import { describe, expect, it } from "@jest/globals";

import { estimateLines, FRAME_INSET, MAX_LONG_SIDE, MIN_LONG_SIDE, paintingBox } from "@/features/painting/layout";

const portrait = { width: 1200, height: 1421 }; // Girl with a Pearl Earring
const landscape = { width: 1600, height: 1267 }; // The Starry Night
const wide = { width: 1600, height: 640 }; // The Last Supper-like

const ratio = (size: { width: number; height: number }) => size.width / size.height;

describe("paintingBox", () => {
  it("keeps the painting's own shape (never cropped)", () => {
    for (const painting of [portrait, landscape, wide]) {
      const box = paintingBox(painting, { width: 330, height: 300 });
      expect(Math.abs(ratio(box) - ratio(painting))).toBeLessThan(0.02);
    }
  });

  it("fits the room, frame included", () => {
    const portraitBox = paintingBox(portrait, { width: 330, height: 300 });
    expect(portraitBox.height + FRAME_INSET).toBeLessThanOrEqual(300);
    const landscapeBox = paintingBox(landscape, { width: 330, height: 400 });
    expect(landscapeBox.width + FRAME_INSET).toBeLessThanOrEqual(330);
  });

  it("does not shrink below the minimum on a small screen (iPhone SE): the page scrolls", () => {
    const box = paintingBox(portrait, { width: 279, height: 120 });
    expect(Math.max(box.width, box.height)).toBeGreaterThanOrEqual(MIN_LONG_SIDE);
    expect(box.width + FRAME_INSET).toBeLessThanOrEqual(279);
  });

  it("never gets wider than the room, even for a wide painting in little height", () => {
    const box = paintingBox(wide, { width: 200, height: 40 });
    expect(box.width + FRAME_INSET).toBeLessThanOrEqual(200);
  });

  it("stops growing on a tablet", () => {
    const box = paintingBox(landscape, { width: 1000, height: 1000 });
    expect(Math.max(box.width, box.height)).toBeLessThanOrEqual(MAX_LONG_SIDE);
  });
});

describe("estimateLines", () => {
  it("is 0 for no text and 1 for a short one", () => {
    expect(estimateLines("", 26, 300)).toBe(0);
    expect(estimateLines("Mona Lisa", 26, 300)).toBe(1);
  });

  it("wraps a long title, and more so at a larger text size", () => {
    expect(estimateLines("Dance at Le Moulin de la Galette", 26, 300)).toBe(2);
    expect(estimateLines("Dance at Le Moulin de la Galette", 26 * 1.4, 300)).toBe(3);
  });
});
