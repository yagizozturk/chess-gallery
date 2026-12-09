import type { SupabaseClient } from "@supabase/supabase-js";
import sharp from "sharp";

export const TILES_BUCKET = "tiles";

export type SliceOptions = { image: string; sectionId: string; maxSide?: number; quality?: number };
export type SliceResult = { rows: number; cols: number; width: number; height: number; version: number; stale: number };

/**
 * Resizes a painting (long side maxSide px, never enlarged), cuts it into the section's grid
 * (row-major, tile 0 = top left) and uploads a new version: tiles/{section}/v{n}/{i}.webp and
 * full.webp, n = sections.tile_version + 1. Then sets the section's tile_version and the painting's
 * width, height and storage_path, and removes older versions. A new version means a new path, so
 * images cached on devices never show an old slicing.
 * Tile edges are rounded to whole pixels, so neighbouring tiles may differ by 1 px.
 */
export async function slicePainting(client: SupabaseClient, options: SliceOptions): Promise<SliceResult> {
  const sectionId = options.sectionId.toLowerCase();
  const maxSide = options.maxSide ?? 1600;
  const quality = options.quality ?? 85;
  const BUCKET = TILES_BUCKET;

  const { data: section, error: sectionError } = await client
    .from("sections")
    .select("id, painting_id, grid_rows, grid_cols, tile_version")
    .eq("id", sectionId)
    .maybeSingle();
  if (sectionError) throw new Error(`Reading the section: ${sectionError.message}`);
  if (!section) throw new Error(`Section ${sectionId} not found`);

  const rows = section.grid_rows as number;
  const cols = section.grid_cols as number;
  const version = (section.tile_version as number) + 1;
  const prefix = `${sectionId}/v${version}`;

  // Resize once; every tile is cut from this image.
  const { data: resized, info } = await sharp(options.image)
    .rotate() // apply EXIF orientation
    .resize({ width: maxSide, height: maxSide, fit: "inside", withoutEnlargement: true })
    .toBuffer({ resolveWithObject: true });
  const width = info.width;
  const height = info.height;

  const uploads: { path: string; body: Buffer }[] = [
    { path: `${prefix}/full.webp`, body: await sharp(resized).webp({ quality }).toBuffer() },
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
      uploads.push({ path: `${prefix}/${r * cols + c}.webp`, body });
    }
  }

  const storage = client.storage.from(BUCKET);
  for (const upload of uploads) {
    const { error } = await storage.upload(upload.path, upload.body, { contentType: "image/webp", upsert: true });
    if (error) throw new Error(`Uploading ${BUCKET}/${upload.path}: ${error.message}`);
  }

  // Switch to the new version only once every file is uploaded.
  const { error: sectionUpdateError } = await client
    .from("sections")
    .update({ tile_version: version })
    .eq("id", sectionId);
  if (sectionUpdateError) throw new Error(`Updating the section: ${sectionUpdateError.message}`);

  const { error: paintingError } = await client
    .from("paintings")
    .update({ width, height, storage_path: `${prefix}/full.webp` })
    .eq("id", section.painting_id as string);
  if (paintingError) throw new Error(`Updating the painting: ${paintingError.message}`);

  // Older versions (v1 … v{n-1}) and files from before versioning ({section}/{i}.webp).
  const stale = await listStale(storage, sectionId, `v${version}`);
  if (stale.length > 0) {
    const { error } = await storage.remove(stale);
    if (error) throw new Error(`Removing old tiles: ${error.message}`);
  }

  return { rows, cols, width, height, version, stale: stale.length };
}

type Bucket = ReturnType<SupabaseClient["storage"]["from"]>;

/** Every object under {sectionId}/ except the current version's folder. */
async function listStale(storage: Bucket, sectionId: string, keep: string): Promise<string[]> {
  const { data: entries, error } = await storage.list(sectionId, { limit: 1000 });
  if (error) throw new Error(`Listing ${TILES_BUCKET}/${sectionId}: ${error.message}`);
  const stale: string[] = [];
  for (const entry of entries ?? []) {
    if (entry.name === keep) continue;
    if (entry.id === null) {
      // A folder (an older version).
      const { data: files, error: folderError } = await storage.list(`${sectionId}/${entry.name}`, { limit: 1000 });
      if (folderError) throw new Error(`Listing ${TILES_BUCKET}/${sectionId}/${entry.name}: ${folderError.message}`);
      stale.push(...(files ?? []).map((file) => `${sectionId}/${entry.name}/${file.name}`));
    } else {
      stale.push(`${sectionId}/${entry.name}`);
    }
  }
  return stale;
}
