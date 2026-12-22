import type { MapFigure } from "@/api/types";
import type { MapDecoration } from "@/features/map/decorations";
import { MIN_FIGURE_SIZE, placeFigures, seededRandom } from "@/features/map/figure-places";
import { shapeRows } from "@/features/map/figure-shape";
import { type FigureSpot, figureSpot, type SidePlace } from "@/features/map/map-rows";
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
    shape: figure.shape ?? null,
    notIn: figure.not_in_sections ?? [],
  }));
}

/** No star of the wall this close to a figure's drawn part: it is wiped out whole. */
const WALL_CLEARANCE = 10;

export type FigureBox = { width: number; height: number; left: number; top: number };

const spots = new Map<string, FigureSpot | null>();

/**
 * Where the figure of a bend stands (aspect: its height / width; shape: its silhouette, figure-shape.ts):
 * in the bend's hollow, as large as its drawn part fits (figureSpot in map-rows.ts). The same for every
 * section of this many steps, so worked out once.
 */
export function figureBox(steps: number, width: number, bend: number, aspect = 1, shape?: string | null): FigureSpot | null {
  const key = `${steps}:${width}:${bend}:${aspect}:${shape ?? ""}`;
  if (!spots.has(key)) spots.set(key, figureSpot(steps, width, bend, aspect, shapeRows(shape)));
  return spots.get(key)!;
}

/**
 * The wall's stars around a figure's drawn part (shape, figure-shape.ts), to be covered in the wall's
 * colour, from the top of the figure's row. rowOffset: the row's top from the top of the list (the wall
 * is fixed to the list). Its empty corners keep their stars: they may reach in beside the route.
 */
export function wallAroundFigure(box: FigureBox, rowOffset: number, width: number, shape?: string | null): Box[] {
  const rows = shapeRows(shape);
  const rowHeight = box.height / rows.length;
  const found = new Map<string, Box>();
  rows.forEach((row, r) => {
    if (!row) return;
    const around = {
      left: box.left + row.from * box.width - WALL_CLEARANCE,
      top: rowOffset + box.top + r * rowHeight - WALL_CLEARANCE,
      width: (row.to - row.from) * box.width + 2 * WALL_CLEARANCE,
      height: rowHeight + 2 * WALL_CLEARANCE,
    };
    for (const piece of wallPiecesIn(width, around)) {
      found.set(`${piece.left}:${piece.top}`, { left: piece.left, top: piece.top - rowOffset, width: piece.width, height: piece.height });
    }
  });
  return [...found.values()];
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
