/**
 * Cuts a section's painting into tiles and uploads them to the private "tiles" bucket.
 *
 *   npm run slice:painting -- --image <path> --section <section uuid> --target local|remote
 *
 *   1. Resizes the image so its long side is --max-side px (default 1600; smaller images are not enlarged).
 *   2. Cuts it into the section's grid_rows x grid_cols tiles, row-major (tile 0 = top left).
 *   3. Uploads tiles/{section_id}/{tile_index}.webp and tiles/{section_id}/full.webp (overwriting),
 *      and removes tiles left over from a larger grid.
 *   4. Sets the painting's width, height and storage_path ({section_id}/full.webp).
 *   5. remote only: stores the storage URL and service key in Vault, so get_section_state can sign URLs
 *      (configure_storage_signing). The local stack gets them from supabase/seed.sql.
 *
 * Tile edges are rounded to whole pixels, so neighbouring tiles may differ by 1 px.
 */
import { parseArgs } from "node:util";

import sharp from "sharp";

import { connect, parseTarget } from "./lib/supabase-target.ts";

const BUCKET = "tiles";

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

  const { data: section, error: sectionError } = await client
    .from("sections")
    .select("id, painting_id, grid_rows, grid_cols")
    .eq("id", sectionId)
    .maybeSingle();
  if (sectionError) throw new Error(`Reading the section: ${sectionError.message}`);
  if (!section) throw new Error(`Section ${sectionId} not found`);

  const rows = section.grid_rows as number;
  const cols = section.grid_cols as number;

  // Resize once; every tile is cut from this image.
  const { data: resized, info } = await sharp(args.image)
    .rotate() // apply EXIF orientation
    .resize({ width: maxSide, height: maxSide, fit: "inside", withoutEnlargement: true })
    .toBuffer({ resolveWithObject: true });
  const width = info.width;
  const height = info.height;

  const uploads: { path: string; body: Buffer }[] = [
    { path: `${sectionId}/full.webp`, body: await sharp(resized).webp({ quality }).toBuffer() },
  ];

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const left = Math.round((c * width) / cols);
      const top = Math.round((r * height) / rows);
      const right = Math.round(((c + 1) * width) / cols);
      const bottom = Math.round(((r + 1) * height) / rows);
      const body = await sharp(resized)
        .extract({ left, top, width: right - left, height: bottom - top })
        .webp({ quality })
        .toBuffer();
      uploads.push({ path: `${sectionId}/${r * cols + c}.webp`, body });
    }
  }

  const storage = client.storage.from(BUCKET);
  for (const upload of uploads) {
    const { error } = await storage.upload(upload.path, upload.body, { contentType: "image/webp", upsert: true });
    if (error) throw new Error(`Uploading ${BUCKET}/${upload.path}: ${error.message}`);
  }

  // Tiles from an earlier, larger grid.
  const expected = new Set(uploads.map((u) => u.path.slice(sectionId.length + 1)));
  const { data: listed, error: listError } = await storage.list(sectionId, { limit: 1000 });
  if (listError) throw new Error(`Listing ${BUCKET}/${sectionId}: ${listError.message}`);
  const stale = (listed ?? []).map((f) => f.name).filter((name) => !expected.has(name));
  if (stale.length > 0) {
    const { error } = await storage.remove(stale.map((name) => `${sectionId}/${name}`));
    if (error) throw new Error(`Removing stale tiles: ${error.message}`);
  }

  const { error: paintingError } = await client
    .from("paintings")
    .update({ width, height, storage_path: `${sectionId}/full.webp` })
    .eq("id", section.painting_id as string);
  if (paintingError) throw new Error(`Updating the painting: ${paintingError.message}`);

  if (target === "remote") {
    const { error } = await client.rpc("configure_storage_signing", {
      p_storage_url: `${url.replace(/\/+$/, "")}/storage/v1`,
      p_service_role_key: serviceKey,
    });
    if (error) throw new Error(`Configuring URL signing: ${error.message}`);
  }

  console.error(
    `Uploaded ${rows * cols} tiles + full.webp (${width}x${height}) to ${BUCKET}/${sectionId}/ on ${target}` +
      (stale.length > 0 ? `; removed ${stale.length} stale file(s)` : ""),
  );
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
