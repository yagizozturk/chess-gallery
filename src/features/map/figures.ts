import type { MapFigure } from "@/api/types";
import type { MapDecoration } from "@/features/map/decorations";
import { MIN_FIGURE_SIZE, placeFigures, seededRandom } from "@/features/map/figure-places";
import type { SidePlace } from "@/features/map/map-rows";
import { type Box, wallPiecesIn } from "@/features/map/wall";

// The figures beside the route come from the cloud (map_figures, get_journey): every assets/map/fig-*
// file, uploaded with `npm run figure:sync` (a square canvas, the figure on a transparent ground).

/** Different figures on each launch; the same ones while the app is open, so they do not jump about. */
const LAUNCH = Math.random().toString(36).slice(2);

/** The journey's figures as decorations, the wall cleared behind them. */
export function figureDecorations(figures: readonly MapFigure[] | undefined, publicUrl: (path: string) => string): MapDecoration[] {
  return (figures ?? []).map((figure) => ({ type: figure.kind, uri: publicUrl(figure.path), figure: true }));
}

/** A figure takes this share of its place's side… */
export const FIGURE_SCALE = 0.85;
/** …and stands this far from the screen's edge, level with the middle of its place. */
export const FIGURE_EDGE = 4;
/** No brick or star of the wall this close to a figure: they are wiped out whole. */
const WALL_CLEARANCE = 10;

/** Where a figure stands in its place's row: smaller than the place, near the screen's edge. */
export function figureBox(place: SidePlace, width: number): { size: number; left: number; top: number } {
  const size = Math.round(place.size * FIGURE_SCALE);
  return {
    size,
    left: place.side === "left" ? FIGURE_EDGE : width - FIGURE_EDGE - size,
    top: place.top + (place.size - size) / 2,
  };
}

/**
 * The wall's bricks and stars around a figure, to be covered in the wall's colour, from the top of the
 * figure's row. rowOffset: the row's top from the top of the list (the wall is fixed to the list).
 */
export function wallAroundFigure(box: { size: number; left: number; top: number }, rowOffset: number, width: number): Box[] {
  const around = {
    left: box.left - WALL_CLEARANCE,
    top: rowOffset + box.top - WALL_CLEARANCE,
    width: box.size + 2 * WALL_CLEARANCE,
    height: box.size + 2 * WALL_CLEARANCE,
  };
  return wallPiecesIn(width, around).map((piece) => ({ left: piece.left, top: piece.top - rowOffset, width: piece.width, height: piece.height }));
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
