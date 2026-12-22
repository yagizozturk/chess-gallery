import type { MapFigure } from "@/api/types";
import type { MapDecoration } from "@/features/map/decorations";
import { MIN_FIGURE_SIZE, placeFigures, seededRandom } from "@/features/map/figure-places";
import type { SidePlace } from "@/features/map/map-rows";
import { type Box, wallPiecesIn } from "@/features/map/wall";

// The figures beside the route come from the cloud (map_figures, get_journey): every file of
// assets/map/right-left, uploaded with `npm run figure:sync` (the figure on a transparent ground, of any
// proportions; its name ends in _right, _left or _mix, the side of the screen it is drawn for).

/** Different figures on each launch; the same ones while the app is open, so they do not jump about. */
const LAUNCH = Math.random().toString(36).slice(2);

/** The journey's figures as decorations, the wall cleared behind them. */
export function figureDecorations(figures: readonly MapFigure[] | undefined, publicUrl: (path: string) => string): MapDecoration[] {
  return (figures ?? []).map((figure) => ({
    type: figure.kind,
    uri: publicUrl(figure.path),
    figure: true,
    side: figure.side ?? "any",
    aspect: Number(figure.aspect) > 0 ? Number(figure.aspect) : 1,
    notIn: figure.not_in_sections ?? [],
  }));
}

/** A figure's longer side takes this share of its place's side… */
export const FIGURE_SCALE = 1;
/** …and it stands this far from the screen's edge, level with the middle of its place. */
export const FIGURE_EDGE = 8;
/** No star of the wall this close to a figure: it is wiped out whole. */
const WALL_CLEARANCE = 10;

export type FigureBox = { width: number; height: number; left: number; top: number };

/**
 * Where a figure stands in its place's row: a box of the figure's own shape (aspect: height / width),
 * its longer side as long as the place, near the screen's edge and level with the middle of the place.
 */
export function figureBox(place: SidePlace, width: number, aspect = 1): FigureBox {
  const size = place.size * FIGURE_SCALE;
  const boxWidth = Math.round(aspect > 1 ? size / aspect : size);
  const boxHeight = Math.round(aspect > 1 ? size : size * aspect);
  return {
    width: boxWidth,
    height: boxHeight,
    left: place.side === "left" ? FIGURE_EDGE : width - FIGURE_EDGE - boxWidth,
    top: place.top + (place.size - boxHeight) / 2,
  };
}

/**
 * The wall's stars around a figure, to be covered in the wall's colour, from the top of the
 * figure's row. rowOffset: the row's top from the top of the list (the wall is fixed to the list).
 */
export function wallAroundFigure(box: FigureBox, rowOffset: number, width: number): Box[] {
  const around = {
    left: box.left - WALL_CLEARANCE,
    top: rowOffset + box.top - WALL_CLEARANCE,
    width: box.width + 2 * WALL_CLEARANCE,
    height: box.height + 2 * WALL_CLEARANCE,
  };
  return wallPiecesIn(width, around).map((piece) => ({ left: piece.left, top: piece.top - rowOffset, width: piece.width, height: piece.height }));
}

/** A section's figures by bend, in the hollows `decorations` leaves empty, each on its own side, none that looks like its painting. */
export function figuresByBend(
  sectionId: string,
  places: readonly SidePlace[],
  decorations: readonly (MapDecoration | null)[],
  figures: readonly MapDecoration[],
): (MapDecoration | null)[] {
  const pool = figures.filter((figure) => !figure.notIn?.includes(sectionId));
  const free = places.map((place, bend) => (!decorations[bend] && place.size >= MIN_FIGURE_SIZE ? place.side : null));
  const decorated = places.filter((_, bend) => decorations[bend]).length;
  const placed = placeFigures(
    free,
    decorated,
    pool.map((figure) => figure.side),
    seededRandom(`${sectionId}:${LAUNCH}`),
  );
  return places.map((_, bend) => {
    const figure = placed.get(bend);
    return figure === undefined ? null : pool[figure]!;
  });
}
