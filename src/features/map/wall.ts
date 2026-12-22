// The faint stars on the wall behind the map (map-backdrop.tsx draws them). They repeat every WALL_TILE
// points down the list and sit at fixed places in it: the backdrop moves with the list, so a star at
// `top` in the tile stands at top + n × WALL_TILE from the top of the list. The wall has no bricks.

/** The pattern repeats every WALL_TILE points, at least one screen tall. */
export const WALL_TILE = 960;

type Star = { side: "left" | "right"; inset: number; top: number; size: number };

const STARS: Star[] = [
  { side: "right", inset: 30, top: 300, size: 16 },
  { side: "left", inset: 40, top: 560, size: 14 },
  { side: "right", inset: 64, top: 690, size: 14 },
  { side: "left", inset: 26, top: 900, size: 12 },
  { side: "left", inset: 70, top: 40, size: 12 },
];

export type WallPiece = { kind: "star"; left: number; top: number; width: number; height: number };
export type Box = { left: number; top: number; width: number; height: number };

/** Every piece of one tile on a screen this wide, top from the top of the tile. */
export function wallPieces(width: number): WallPiece[] {
  return STARS.map((star) => ({
    kind: "star",
    left: star.side === "left" ? star.inset : width - star.inset - star.size,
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
