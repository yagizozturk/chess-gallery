// The words that go with the share card (specs/029-growth-basics, FR-015): Wordle style, the tiles as
// a grid of squares, never the painting's name.

/** A won painting: named from some of its tiles, or opened by solving every step. */
export type ShareKind = "guess" | "complete";

export const OPEN_TILE = "🟨";
export const CLOSED_TILE = "⬛";

/** The painting's tiles, row by row (tile 0 top left): an open one yellow, a closed one black. */
export function shareGrid(rows: number, cols: number, openTiles: Iterable<number>): string {
  const open = new Set(openTiles);
  const lines: string[] = [];
  for (let r = 0; r < rows; r++) {
    let line = "";
    for (let c = 0; c < cols; c++) line += open.has(r * cols + c) ? OPEN_TILE : CLOSED_TILE;
    lines.push(line);
  }
  return lines.join("\n");
}

/** The headline ("Chess Gallery · Section 3 · guessed in 5/12 tiles"), the grid, and the store link if there is one. */
export function shareMessage({ headline, grid, url }: { headline: string; grid: string; url: string | null }): string {
  return [headline, grid, url].filter(Boolean).join("\n");
}
