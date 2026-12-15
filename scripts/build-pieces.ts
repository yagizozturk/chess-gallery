/**
 * Makes the board's piece images from the artist's set.
 *
 *   npm run pieces:build
 *
 * Reads assets/pieces/ivory_chess/ivory_{piece}.png and assets/pieces/charcoal_chess/charcoal_{piece}.png
 * (piece: king, queen, rook, bishop, knight, pawn), and writes assets/pieces/board/{w|b}{k|q|r|b|n|p}.png,
 * SIZE px square, which the app bundles (src/features/puzzle/board/piece-art.tsx).
 *
 * The sources are drawn on one square canvas each, every piece standing on the same line, so they are only
 * scaled here, never cropped or moved: a square on the board then shows the canvas as it is.
 */
import { mkdirSync } from "node:fs";

import sharp from "sharp";

/** A square is about 50 pt on a phone, so 150 px at @3x; this leaves room for the drag lift and the camera. */
const SIZE = 256;
const ROOT = "assets/pieces";
const PIECES = { k: "king", q: "queen", r: "rook", b: "bishop", n: "knight", p: "pawn" } as const;
const SETS = { w: "ivory", b: "charcoal" } as const;

mkdirSync(`${ROOT}/board`, { recursive: true });

for (const [color, set] of Object.entries(SETS)) {
  for (const [symbol, name] of Object.entries(PIECES)) {
    const source = `${ROOT}/${set}_chess/${set}_${name}.png`;
    const { width, height } = await sharp(source).metadata();
    if (width !== height) throw new Error(`${source} is ${width}×${height}: the canvas has to be square`);
    const target = `${ROOT}/board/${color}${symbol}.png`;
    await sharp(source).resize(SIZE, SIZE, { kernel: "lanczos3" }).png({ compressionLevel: 9, palette: false }).toFile(target);
    console.log(`${source} → ${target}`);
  }
}
