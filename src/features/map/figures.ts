import type { MapDecoration } from "@/features/map/decorations";
import { MIN_FIGURE_SIZE, placeFigures, seededRandom } from "@/features/map/figure-places";
import type { SidePlace } from "@/features/map/map-rows";

// The figures beside the route: every assets/map/fig-*.png, found by the bundler, so a new figure only
// needs its file there (a square canvas, the figure on a transparent ground, in the wall's dark violet).

const files = require.context("../../../assets/map", false, /^\.\/fig-.*\.png$/);

export const FIGURES: readonly number[] = files
  .keys()
  .sort()
  .map((key) => files(key) as number);

/** Different figures on each launch; the same ones while the app is open, so they do not jump about. */
const LAUNCH = Math.random().toString(36).slice(2);

/** A section's figures by bend, in the hollows `decorations` leaves empty. */
export function figuresByBend(sectionId: string, steps: number, places: readonly SidePlace[], decorations: readonly (MapDecoration | null)[]): (MapDecoration | null)[] {
  const free = places.map((place, bend) => !decorations[bend] && place.size >= MIN_FIGURE_SIZE);
  const placed = placeFigures(steps, free, FIGURES.length, seededRandom(`${sectionId}:${LAUNCH}`));
  return places.map((_, bend) => {
    const figure = placed.get(bend);
    return figure === undefined ? null : { type: "asset", source: FIGURES[figure]! };
  });
}
