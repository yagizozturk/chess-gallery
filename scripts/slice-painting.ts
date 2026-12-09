/**
 * Cuts a section's painting into tiles and uploads them to the private "tiles" bucket.
 *
 *   npm run slice:painting -- --image <path> --section <section uuid> --target local|remote
 *
 *   1. Resizes the image so its long side is --max-side px (default 1600; smaller images are not enlarged).
 *   2. Cuts it into the section's grid_rows x grid_cols tiles, row-major (tile 0 = top left).
 *   3. Uploads a new version: tiles/{section_id}/v{n}/{tile_index}.webp and .../v{n}/full.webp,
 *      n = sections.tile_version + 1.
 *   4. Sets the section's tile_version and the painting's width, height and storage_path, then
 *      removes older versions (devices cache by path, so a new version is never shown stale).
 *   5. remote only: stores the storage URL and service key in Vault, so get_section_state can sign URLs
 *      (configure_storage_signing). The local stack gets them from supabase/seed.sql.
 *
 */
import { parseArgs } from "node:util";

import { slicePainting, TILES_BUCKET } from "./lib/slice.ts";
import { connect, parseTarget } from "./lib/supabase-target.ts";

const { values: args } = parseArgs({
  options: {
    image: { type: "string" },
    section: { type: "string" },
    target: { type: "string", default: "local" },
    "max-side": { type: "string", default: "1600" },
    quality: { type: "string", default: "85" },
  },
  strict: true,
});

async function main(): Promise<void> {
  if (!args.image) throw new Error("--image <path> is required");
  if (!args.section || !/^[0-9a-f-]{36}$/i.test(args.section)) throw new Error("--section <section uuid> is required");
  const maxSide = Number(args["max-side"]);
  const quality = Number(args.quality);
  if (!Number.isInteger(maxSide) || maxSide < 64) throw new Error("--max-side must be an integer >= 64");
  if (!Number.isInteger(quality) || quality < 1 || quality > 100) throw new Error("--quality must be 1-100");

  const target = parseTarget(args.target);
  const { client, url, serviceKey } = connect(target);
  const sectionId = args.section.toLowerCase();

  const { rows, cols, width, height, version, stale } = await slicePainting(client, {
    image: args.image,
    sectionId: args.section,
    maxSide,
    quality,
  });

  if (target === "remote") {
    const { error } = await client.rpc("configure_storage_signing", {
      p_storage_url: `${url.replace(/\/+$/, "")}/storage/v1`,
      p_service_role_key: serviceKey,
    });
    if (error) throw new Error(`Configuring URL signing: ${error.message}`);
  }

  console.error(
    `Uploaded ${rows * cols} tiles + full.webp (${width}x${height}) to ${TILES_BUCKET}/${sectionId}/v${version}/ on ${target}` +
      (stale > 0 ? `; removed ${stale} stale file(s)` : ""),
  );
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
