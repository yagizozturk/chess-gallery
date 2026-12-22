import { describe, expect, it } from "@jest/globals";

import type { MapDecoration } from "@/features/map/decorations";
import { figuresByBend } from "@/features/map/figures";
import { sidePlaces } from "@/features/map/map-rows";

describe("figuresByBend", () => {
  const places = sidePlaces(16, 390);
  const empty = places.map(() => null);
  const swirl: MapDecoration = { type: "image", uri: "swirl", figure: true, side: "any", notIn: ["starry"] };
  const cat: MapDecoration = { type: "image", uri: "cat", figure: true, side: "any", notIn: [] };

  it("keeps a figure out of the sections of the painting it looks like", () => {
    const shown = figuresByBend("starry", 16, places, empty, [swirl, cat]).filter(Boolean);
    expect(shown.length).toBeGreaterThan(0);
    expect(shown.every((figure) => figure === cat)).toBe(true);
    expect(figuresByBend("starry", 16, places, empty, [swirl])).toEqual(places.map(() => null));
  });

  it("shows it in the other sections", () => {
    expect(figuresByBend("kiss", 16, places, empty, [swirl, cat]).filter(Boolean)).toContain(swirl);
  });
});
