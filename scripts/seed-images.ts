/**
 * Slices the seed paintings into the local stack's tiles bucket (run by `npm run db:reset`,
 * since a reset drops the storage records). Images missing from scripts/data/ are skipped.
 *
 *   npm run seed:images
 */
import { existsSync } from "node:fs";

import { slicePainting } from "./lib/slice.ts";
import { connect } from "./lib/supabase-target.ts";

const SEED_IMAGES = [
  { file: "scripts/data/girl-with-a-pearl-earring.jpg", sectionId: "00000000-0000-4000-8000-000000000101" },
  { file: "scripts/data/starry-night.jpg", sectionId: "00000000-0000-4000-8000-000000000102" },
];

async function main(): Promise<void> {
  const { client } = connect("local");
  let missing = 0;
  for (const { file, sectionId } of SEED_IMAGES) {
    if (!existsSync(file)) {
      console.error(`skipped ${file}: not found (see scripts/data/README.md)`);
      missing++;
      continue;
    }
    const { rows, cols, width, height, version } = await slicePainting(client, { image: file, sectionId });
    console.error(`sliced ${file} → tiles/${sectionId}/v${version}/ (${rows}x${cols}, ${width}x${height})`);
  }
  if (missing > 0) console.error(`${missing} seed image(s) missing; those sections show no tiles.`);
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
