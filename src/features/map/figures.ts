import type { JourneySectionStatus, MapFigure } from "@/api/types";
import type { MapDecoration } from "@/features/map/decorations";
import { fitsSide, MIN_FIGURE_SIZE, placeFigures, placeRiveFigures, seededRandom } from "@/features/map/figure-places";
import { shapeRows } from "@/features/map/figure-shape";
import { type FigureSpot, figureSpot, MAX_FIGURE, MAX_RIVE, MAX_SKY, type SidePlace } from "@/features/map/map-rows";
import { type Box, wallPiecesIn } from "@/features/map/wall";

// The figures beside the route come from the cloud (map_figures, get_journey): every file of
// assets/map/right-left, uploaded with `npm run figure:sync` (the figure on a transparent ground, of any
// proportions; its name ends in _right, _left or _mix, the side of the screen it is drawn for). The
// hollows left after them get a sky motif (journey.skies, from assets/map/fix-sky): no bare wall.

/** Different figures on each launch; the same ones while the app is open, so they do not jump about. */
const LAUNCH = Math.random().toString(36).slice(2);

/** The journey's figures (or sky motifs) as decorations, the wall cleared behind them. */
export function figureDecorations(figures: readonly MapFigure[] | undefined, publicUrl: (path: string) => string, sky = false): MapDecoration[] {
  return (figures ?? []).map((figure) => ({
    type: figure.kind,
    uri: publicUrl(figure.path),
    figure: true,
    ...(sky ? { sky: true } : {}),
    side: figure.side ?? "any",
    aspect: Number(figure.aspect) > 0 ? Number(figure.aspect) : 1,
    shape: figure.shape ?? null,
    notIn: figure.not_in_sections ?? [],
  }));
}

/**
 * The figures a section may get: the cloud's everywhere, the Rive figures (rive-figures.ts) only in a
 * section the player has reached (not locked), and not with Reduce Motion on (they would stand still,
 * and there are no still pictures of them yet).
 */
export function sectionFigurePool(
  status: JourneySectionStatus,
  figures: readonly MapDecoration[],
  riveFigures: readonly MapDecoration[],
  reduceMotion: boolean,
): readonly MapDecoration[] {
  return status === "locked" || reduceMotion || riveFigures.length === 0 ? figures : [...figures, ...riveFigures];
}

/** No star of the wall this close to a figure's drawn part: it is wiped out whole. */
const WALL_CLEARANCE = 10;

export type FigureBox = { width: number; height: number; left: number; top: number };

const spots = new Map<string, FigureSpot | null>();

/** A figure's longer side at the most: a sky motif and a Rive figure stay smaller than a picture. */
export function figureMax(figure: Pick<MapDecoration, "type" | "sky">): number {
  if (figure.sky) return MAX_SKY;
  return figure.type === "rive" ? MAX_RIVE : MAX_FIGURE;
}

/**
 * Where the figure of a bend stands (aspect: its height / width; shape: its silhouette, figure-shape.ts;
 * max: its longer side at the most, figureMax): in the bend's hollow, as large as its drawn part fits
 * (figureSpot in map-rows.ts). The same for every section of this many steps, so worked out once.
 */
export function figureBox(steps: number, width: number, bend: number, aspect = 1, shape?: string | null, max = MAX_FIGURE): FigureSpot | null {
  const key = `${steps}:${width}:${bend}:${aspect}:${shape ?? ""}:${max}`;
  if (!spots.has(key)) spots.set(key, figureSpot(steps, width, bend, aspect, shapeRows(shape), max));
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

/**
 * A section's figures by bend, in the hollows `decorations` leaves empty, each on its own side, none that
 * looks like its painting. The Rive figures first: RIVE_PER_SECTION of them, apart (placeRiveFigures);
 * then the cloud's figures, until FIGURE_SHARE of the hollows hold a picture.
 */
export function figuresByBend(
  sectionId: string,
  places: readonly SidePlace[],
  decorations: readonly (MapDecoration | null)[],
  figures: readonly MapDecoration[],
): (MapDecoration | null)[] {
  const allowed = figures.filter((figure) => !figure.notIn?.includes(sectionId));
  const rive = allowed.filter((figure) => figure.type === "rive");
  const pool = allowed.filter((figure) => figure.type !== "rive");
  const random = seededRandom(`${sectionId}:${LAUNCH}`);
  const free = places.map((place, bend) => (!decorations[bend] && place.size >= MIN_FIGURE_SIZE ? place.side : null));
  const out: (MapDecoration | null)[] = places.map(() => null);
  for (const [bend, figure] of placeRiveFigures(free, rive.map((figure) => figure.side), random)) {
    out[bend] = rive[figure]!;
    free[bend] = null;
  }
  const decorated = places.filter((_, bend) => decorations[bend] || out[bend]).length;
  const placed = placeFigures(
    free,
    decorated,
    pool.map((figure) => figure.side),
    random,
  );
  for (const [bend, figure] of placed) out[bend] = pool[figure]!;
  return out;
}

/**
 * A section's sky motifs by bend: one in every hollow that neither a decoration nor a figure fills, at
 * random (the same while the app is open), each on its own side and none that looks like the painting.
 * A motif comes back in a section only when every other one is already there, and never in the bend
 * next to itself.
 */
export function skiesByBend(
  sectionId: string,
  places: readonly SidePlace[],
  decorations: readonly (MapDecoration | null)[],
  figures: readonly (MapDecoration | null)[],
  skies: readonly MapDecoration[],
): (MapDecoration | null)[] {
  const pool = skies.filter((sky) => !sky.notIn?.includes(sectionId));
  const random = seededRandom(`${sectionId}:${LAUNCH}:sky`);
  const order = pool.map((sky) => ({ sky, key: random() })).sort((a, b) => a.key - b.key).map(({ sky }) => sky);
  const out: (MapDecoration | null)[] = places.map(() => null);
  const uses = new Map<MapDecoration, number>();
  places.forEach((place, bend) => {
    if (decorations[bend] || figures[bend]) return;
    const fits = order.filter((sky) => fitsSide(sky.side, place.side) && sky !== out[bend - 1]);
    if (fits.length === 0) return;
    const least = Math.min(...fits.map((sky) => uses.get(sky) ?? 0));
    const sky = fits.find((candidate) => (uses.get(candidate) ?? 0) === least)!;
    uses.set(sky, least + 1);
    out[bend] = sky;
  });
  return out;
}
