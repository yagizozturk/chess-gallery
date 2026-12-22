import { describe, expect, it } from "@jest/globals";

import type { MapDecoration } from "@/features/map/decorations";
import { figureBox, figuresByBend, skiesByBend } from "@/features/map/figures";
import { MAX_SKY, sidePlaces } from "@/features/map/map-rows";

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
      const box = figureBox(16, 390, bend, 0.5, null, true)!;
      expect(Math.max(box.width, box.height)).toBeLessThanOrEqual(MAX_SKY);
    });
  });
});
