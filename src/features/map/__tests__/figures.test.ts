import { describe, expect, it } from "@jest/globals";

import type { MapDecoration } from "@/features/map/decorations";
import { figureBox, figureMax, figuresByBend, sectionFigurePool, skiesByBend } from "@/features/map/figures";
import { RIVE_ARTBOARD, RIVE_FIGURES, riveFigureDecorations } from "@/features/map/rive-figures";
import { MAX_FIGURE, MAX_RIVE, MAX_SKY, sidePlaces } from "@/features/map/map-rows";

describe("figuresByBend", () => {
  const places = sidePlaces(16, 390);
  const empty = places.map(() => null);
  const swirl: MapDecoration = { type: "image", uri: "swirl", figure: true, side: "any", notIn: ["starry"] };
  const cat: MapDecoration = { type: "image", uri: "cat", figure: true, side: "any", notIn: [] };

  it("keeps a figure out of the sections of the painting it looks like", () => {
    const shown = figuresByBend("starry", places, empty, [swirl, cat]).filter(Boolean);
    expect(shown.length).toBeGreaterThan(0);
    expect(shown.every((figure) => figure === cat)).toBe(true);
    expect(figuresByBend("starry", places, empty, [swirl])).toEqual(places.map(() => null));
  });

  it("shows it in the other sections", () => {
    expect(figuresByBend("kiss", places, empty, [swirl, cat]).filter(Boolean)).toContain(swirl);
  });
});

describe("figuresByBend with the Rive figures", () => {
  const rive = riveFigureDecorations();
  const cat: MapDecoration = { type: "image", uri: "cat", figure: true, side: "any", notIn: [] };
  const riveBends = (shown: (MapDecoration | null)[]) => shown.flatMap((figure, bend) => (figure?.type === "rive" ? [bend] : []));

  it("puts two in every reached section, different ones", () => {
    for (const steps of [9, 12, 16]) {
      for (const id of ["a", "b", "c", "d", "e", "f"]) {
        const places = sidePlaces(steps, 390);
        const shown = figuresByBend(id, places, places.map(() => null), [...rive, cat]);
        const bends = riveBends(shown);
        expect(bends).toHaveLength(2);
        expect(shown[bends[0]!]).not.toBe(shown[bends[1]!]);
      }
    }
  });

  it("never in neighbouring bends when there is room (3 bends: the bottom and the top)", () => {
    for (const steps of [12, 16]) {
      for (const id of ["a", "b", "c", "d", "e", "f", "g", "h"]) {
        const places = sidePlaces(steps, 390);
        const [first, second] = riveBends(figuresByBend(id, places, places.map(() => null), rive));
        expect(Math.abs(first! - second!)).toBeGreaterThanOrEqual(2);
      }
    }
    const three = sidePlaces(12, 390);
    expect(three).toHaveLength(3);
    expect(riveBends(figuresByBend("x", three, three.map(() => null), rive))).toEqual([0, 2]);
  });
});

describe("skiesByBend", () => {
  const places = sidePlaces(16, 390);
  const sky = (uri: string, notIn: string[] = []): MapDecoration => ({ type: "image", uri, figure: true, sky: true, side: "any", notIn });
  const skies = ["moon", "cloud", "saturn", "comet"].map((uri) => sky(uri));
  const cat: MapDecoration = { type: "image", uri: "cat", figure: true, side: "any", notIn: [] };

  it("fills every hollow no decoration or figure fills, and only those", () => {
    const decorations = places.map((_, bend) => (bend === 0 ? cat : null));
    const figures = places.map((_, bend) => (bend === 3 ? cat : null));
    const shown = skiesByBend("kiss", places, decorations, figures, skies);
    shown.forEach((one, bend) => expect(one === null).toBe(bend === 0 || bend === 3));
  });

  it("repeats a motif only when every other one is there, never in the next bend", () => {
    const empty = places.map(() => null);
    const shown = skiesByBend("kiss", places, empty, empty, skies);
    expect(new Set(shown.slice(0, 4)).size).toBe(4);
    for (let bend = 1; bend < shown.length; bend++) expect(shown[bend]).not.toBe(shown[bend - 1]);
  });

  it("keeps a motif out of the sections of the painting it looks like", () => {
    const empty = places.map(() => null);
    const shown = skiesByBend("starry", places, empty, empty, [sky("swirl", ["starry"]), skies[0]!, skies[1]!]);
    expect(shown.every((one) => one?.uri !== "swirl")).toBe(true);
    expect(skiesByBend("starry", places, empty, empty, [])).toEqual(places.map(() => null));
  });

  it("is smaller than a figure", () => {
    places.forEach((_, bend) => {
      const box = figureBox(16, 390, bend, 0.5, null, MAX_SKY)!;
      expect(Math.max(box.width, box.height)).toBeLessThanOrEqual(MAX_SKY);
    });
  });
});

describe("sectionFigurePool", () => {
  const cat: MapDecoration = { type: "image", uri: "cat", figure: true, side: "any", notIn: [] };
  const rive = riveFigureDecorations();

  it("adds the Rive figures only to sections the player has reached", () => {
    expect(sectionFigurePool("active", [cat], rive, false)).toEqual([cat, ...rive]);
    expect(sectionFigurePool("completed", [], rive, false)).toEqual(rive);
    expect(sectionFigurePool("locked", [cat], rive, false)).toEqual([cat]);
  });

  it("leaves them out with Reduce Motion on", () => {
    expect(sectionFigurePool("active", [cat], rive, true)).toEqual([cat]);
  });

  it("puts no Rive figure in a locked section", () => {
    const places = sidePlaces(12, 390);
    const empty = places.map(() => null);
    const shown = figuresByBend("locked-one", places, empty, sectionFigurePool("locked", [], rive, false));
    expect(shown.every((figure) => figure === null)).toBe(true);
    const reached = figuresByBend("reached-one", places, empty, sectionFigurePool("active", [], rive, false));
    expect(reached.some((figure) => figure?.type === "rive")).toBe(true);
  });
});

describe("the Rive figures", () => {
  it("each has a 16 × 16 silhouette and a crop inside its artboard", () => {
    expect(RIVE_FIGURES.map((figure) => figure.id).sort()).toEqual(["elephant", "mona-lisa-map", "pawn-dream", "pony-knight", "scream", "starry-kitten", "thinker"]);
    for (const { crop, shape } of RIVE_FIGURES) {
      const rows = shape.split("/");
      expect(rows).toHaveLength(16);
      expect(rows.every((row) => /^[01]{16}$/.test(row))).toBe(true);
      expect(crop.x).toBeGreaterThanOrEqual(0);
      expect(crop.y).toBeGreaterThanOrEqual(0);
      expect(crop.x + crop.width).toBeLessThanOrEqual(RIVE_ARTBOARD);
      expect(crop.y + crop.height).toBeLessThanOrEqual(RIVE_ARTBOARD);
    }
  });

  it("is no larger than MAX_RIVE in any bend", () => {
    expect(MAX_RIVE).toBeLessThan(MAX_FIGURE);
    for (const figure of riveFigureDecorations()) {
      expect(figureMax(figure)).toBe(MAX_RIVE);
      for (const steps of [9, 12, 16]) {
        sidePlaces(steps, 390).forEach((_, bend) => {
          const box = figureBox(steps, 390, bend, figure.aspect, figure.shape, figureMax(figure));
          if (box) expect(Math.max(box.width, box.height)).toBeLessThanOrEqual(MAX_RIVE);
        });
      }
    }
  });

  it("keeps the Scream, Mona Lisa and the Starry Night kitten out of the section of their own painting", () => {
    const places = sidePlaces(12, 390);
    const empty = places.map(() => null);
    for (const id of ["scream", "mona-lisa-map", "starry-kitten"]) {
      const [section, ...more] = RIVE_FIGURES.find((figure) => figure.id === id)!.notIn;
      expect(section).toBeDefined();
      expect(more).toEqual([]);
      const shown = figuresByBend(section!, places, empty, riveFigureDecorations());
      expect(shown.filter((figure) => figure?.type === "rive")).toHaveLength(2);
      expect(shown.some((figure) => figure?.rive === id)).toBe(false);
      // …and it is one of the two somewhere else, whatever this launch draws.
      const pool = riveFigureDecorations().filter((figure) => figure.rive === id);
      expect(figuresByBend("another-section", places, empty, pool).some((figure) => figure?.rive === id)).toBe(true);
    }
  });
});
