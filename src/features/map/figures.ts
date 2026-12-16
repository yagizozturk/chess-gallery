import type { MapFigure } from "@/api/types";
import type { MapDecoration } from "@/features/map/decorations";
import { MIN_FIGURE_SIZE, placeFigures, seededRandom } from "@/features/map/figure-places";
import type { SidePlace } from "@/features/map/map-rows";

// The figures beside the route come from the cloud (map_figures, get_journey): every assets/map/fig-*
// file, uploaded with `npm run figure:sync` (a square canvas, the figure on a transparent ground).

/** Different figures on each launch; the same ones while the app is open, so they do not jump about. */
const LAUNCH = Math.random().toString(36).slice(2);

/** The journey's figures as decorations, the wall cleared behind them. */
export function figureDecorations(figures: readonly MapFigure[] | undefined, publicUrl: (path: string) => string): MapDecoration[] {
  return (figures ?? []).map((figure) => ({ type: figure.kind, uri: publicUrl(figure.path), clear: true }));
}

/** A section's figures by bend, in the hollows `decorations` leaves empty. */
export function figuresByBend(
  sectionId: string,
  steps: number,
  places: readonly SidePlace[],
  decorations: readonly (MapDecoration | null)[],
  figures: readonly MapDecoration[],
): (MapDecoration | null)[] {
  const free = places.map((place, bend) => !decorations[bend] && place.size >= MIN_FIGURE_SIZE);
  const placed = placeFigures(steps, free, figures.length, seededRandom(`${sectionId}:${LAUNCH}`));
  return places.map((_, bend) => {
    const figure = placed.get(bend);
    return figure === undefined ? null : figures[figure]!;
  });
}
