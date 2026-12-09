import type { SupabaseClient } from "@supabase/supabase-js";
import sharp from "sharp";

export const TILES_BUCKET = "tiles";

export type SliceOptions = { image: string; sectionId: string; maxSide?: number; quality?: number };
export type SliceResult = { rows: number; cols: number; width: number; height: number; stale: number };

/**
 * Resizes a painting (long side maxSide px, never enlarged), cuts it into the section's grid
 * (row-major, tile 0 = top left), uploads tiles/{section}/{i}.webp and full.webp, removes tiles left
 * over from a larger grid, and sets the painting's width, height and storage_path.
 * Tile edges are rounded to whole pixels, so neighbouring tiles may differ by 1 px.
 */
export async function slicePainting(client: SupabaseClient, options: SliceOptions): Promise<SliceResult> {
  const sectionId = options.sectionId.toLowerCase();
  const maxSide = options.maxSide ?? 1600;
  const quality = options.quality ?? 85;
  const BUCKET = TILES_BUCKET;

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
  const { data: resized, info } = await sharp(options.image)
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

  return { rows, cols, width, height, stale: stale.length };
}
