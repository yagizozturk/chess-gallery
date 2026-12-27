// The faint stars on the wall behind the map (map-backdrop.tsx draws them). They repeat every WALL_TILE
// points down the list and sit at fixed places in it: the backdrop moves with the list, so a star at
// `top` in the tile stands at top + n × WALL_TILE from the top of the list. The wall has no bricks.

/** The pattern repeats every WALL_TILE points, at least one screen tall. */
export const WALL_TILE = 960;

// x: the star's middle across the screen (0 left edge, 1 right edge), so it scatters the same on any width.
// Most stand beside the route; the few in the middle show between its steps (the steps cover the rest).
type Star = { x: number; top: number; size: number };

const STARS: Star[] = [
  { x: 0.2, top: 40, size: 12 },
  { x: 0.9, top: 70, size: 8 },
  { x: 0.06, top: 150, size: 7 },
  { x: 0.72, top: 190, size: 10 },
  { x: 0.34, top: 250, size: 6 },
  { x: 0.9, top: 300, size: 16 },
  { x: 0.13, top: 360, size: 10 },
  { x: 0.62, top: 420, size: 6 },
  { x: 0.96, top: 470, size: 8 },
  { x: 0.27, top: 500, size: 8 },
  { x: 0.13, top: 570, size: 14 },
  { x: 0.8, top: 600, size: 7 },
  { x: 0.83, top: 700, size: 14 },
  { x: 0.42, top: 740, size: 6 },
  { x: 0.05, top: 760, size: 8 },
  { x: 0.67, top: 820, size: 9 },
  { x: 0.1, top: 900, size: 12 },
  { x: 0.93, top: 910, size: 7 },
];

export type WallPiece = { kind: "star"; left: number; top: number; width: number; height: number };
export type Box = { left: number; top: number; width: number; height: number };

/** Every piece of one tile on a screen this wide, top from the top of the tile. */
export function wallPieces(width: number): WallPiece[] {
  return STARS.map((star) => ({
    kind: "star",
    left: Math.round(star.x * width - star.size / 2),
    top: star.top,
    width: star.size,
    height: star.size,
  }));
}

const overlap = (a: Box, b: Box) =>
  a.left < b.left + b.width && b.left < a.left + a.width && a.top < b.top + b.height && b.top < a.top + a.height;

/** The whole pieces that touch a box (from the top of the list), from the top of the list. */
export function wallPiecesIn(width: number, box: Box): WallPiece[] {
  const found: WallPiece[] = [];
  const first = Math.floor(box.top / WALL_TILE) - 1;
  const last = Math.floor((box.top + box.height) / WALL_TILE);
  for (let tile = first; tile <= last; tile++) {
    for (const piece of wallPieces(width)) {
      const placed = { ...piece, top: piece.top + tile * WALL_TILE };
      if (overlap(placed, box)) found.push(placed);
    }
  }
  return found;
}
