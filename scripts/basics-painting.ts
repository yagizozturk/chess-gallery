/**
 * Cuts the painting of "Learn the Basics" (specs/038-learn-the-basics) into the app: its lessons work
 * offline, so its 24 tiles and the whole picture are bundled in assets/basics, not in the tiles bucket.
 *
 *   npm run basics:painting -- --image <path to the museum's picture>
 *
 * The picture: The Metropolitan Museum of Art, Open Access (CC0), object 45434,
 * https://www.metmuseum.org/art/collection/search/45434, image DP130155.jpg.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { parseArgs } from "node:util";

import { BASICS_COLS, BASICS_ROWS } from "../src/features/basics/grid.ts";
import { cutPainting } from "./lib/cut.ts";

const OUTPUT = "assets/basics";

const { values: args } = parseArgs({
  options: {
    image: { type: "string" },
    "max-side": { type: "string", default: "1500" },
    quality: { type: "string", default: "80" },
  },
  strict: true,
});

async function main(): Promise<void> {
  if (!args.image) throw new Error("--image <path> is required");
  const { width, height, full, tiles } = await cutPainting({
    image: args.image,
    rows: BASICS_ROWS,
    cols: BASICS_COLS,
    maxSide: Number(args["max-side"]),
    quality: Number(args.quality),
  });
  mkdirSync(OUTPUT, { recursive: true });
  writeFileSync(path.join(OUTPUT, "full.webp"), full);
  tiles.forEach((tile, index) => writeFileSync(path.join(OUTPUT, `${index}.webp`), tile));
  const kilobytes = Math.round([full, ...tiles].reduce((sum, file) => sum + file.length, 0) / 1024);
  console.error(`${OUTPUT}: ${tiles.length} tiles + full.webp, ${width}x${height}, ${kilobytes} KB (src/features/basics/painting.ts holds the size)`);
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
