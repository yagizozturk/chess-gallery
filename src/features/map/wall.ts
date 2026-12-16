// The faint bricks and stars on the wall behind the map (map-backdrop.tsx draws them). They repeat every
// WALL_TILE points down the list and sit at fixed places in it: the backdrop moves with the list, so a
// piece at `top` in the tile stands at top + n × WALL_TILE from the top of the list.

/** The pattern repeats every WALL_TILE points, at least one screen tall. */
export const WALL_TILE = 960;
export const BRICK = { height: 20, gap: 5, radius: 6 };

/** A few bricks of the wall showing through, held to the left or right edge (inset: from that edge). */
type Bricks = { side: "left" | "right"; inset: number; top: number; rows: { dx: number; width: number }[][] };
type Star = { side: "left" | "right"; inset: number; top: number; size: number };

const BRICKS: Bricks[] = [
  { side: "right", inset: 18, top: 70, rows: [[{ dx: 28, width: 46 }], [{ dx: 0, width: 50 }]] },
  { side: "left", inset: 14, top: 190, rows: [[{ dx: 28, width: 54 }], [{ dx: 0, width: 50 }, { dx: 55, width: 54 }]] },
  { side: "right", inset: 10, top: 470, rows: [[{ dx: 0, width: 48 }], [{ dx: 30, width: 52 }]] },
  { side: "left", inset: 20, top: 650, rows: [[{ dx: 0, width: 52 }]] },
  { side: "right", inset: 24, top: 800, rows: [[{ dx: 0, width: 50 }], [{ dx: 34, width: 50 }]] },
];

const STARS: Star[] = [
  { side: "right", inset: 30, top: 300, size: 16 },
  { side: "left", inset: 40, top: 560, size: 14 },
  { side: "right", inset: 64, top: 690, size: 14 },
  { side: "left", inset: 26, top: 900, size: 12 },
  { side: "left", inset: 70, top: 40, size: 12 },
];

export type WallPiece = { kind: "brick" | "star"; left: number; top: number; width: number; height: number };
export type Box = { left: number; top: number; width: number; height: number };

/** Every piece of one tile on a screen this wide, top from the top of the tile. */
export function wallPieces(width: number): WallPiece[] {
  const x = (side: "left" | "right", inset: number, size: number) => (side === "left" ? inset : width - inset - size);
  const pieces: WallPiece[] = [];
  for (const group of BRICKS) {
    const groupWidth = Math.max(...group.rows.map((row) => Math.max(...row.map((brick) => brick.dx + brick.width))));
    const left = x(group.side, group.inset, groupWidth);
    group.rows.forEach((row, r) => {
      for (const brick of row) {
        pieces.push({ kind: "brick", left: left + brick.dx, top: group.top + r * (BRICK.height + BRICK.gap), width: brick.width, height: BRICK.height });
      }
    });
  }
  for (const star of STARS) pieces.push({ kind: "star", left: x(star.side, star.inset, star.size), top: star.top, width: star.size, height: star.size });
  return pieces;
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
