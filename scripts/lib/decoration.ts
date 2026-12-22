/**
 * A decoration at a bend of a section's route on the map (specs/012-map-decorations).
 * Used by `npm run decoration:set` (one bend by hand) and `npm run decoration:sync` (assets/map/decorations.json).
 *
 * The file goes to the public decorations bucket at {section_id}/{bend}-{hash}.{ext}: a new file gets
 * a new path, so devices never show a cached old one. The bend's older file is then removed.
 * Nothing on a decoration may give the painting away.
 */
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { extname } from "node:path";

import type { SupabaseClient } from "@supabase/supabase-js";

const BUCKET = "decorations";
const MAX_BYTES = 2 * 1024 * 1024;
const TYPES: Record<string, { kind: "lottie" | "image"; mime: string }> = {
  ".json": { kind: "lottie", mime: "application/json" },
  ".png": { kind: "image", mime: "image/png" },
  ".webp": { kind: "image", mime: "image/webp" },
  ".gif": { kind: "image", mime: "image/gif" },
};
export const DECORATION_EXTENSIONS = Object.keys(TYPES);

/** As bendLengths in src/features/map/map-rows.ts (2 steps per bend, the top one 3 when they do not pair up). */
export function bendCount(steps: number): number {
  return Math.max(1, Math.floor((steps - 1) / 2));
}

export type DecorationUpload = {
  bytes: Buffer;
  kind: "lottie" | "image";
  mime: string;
  path: (sectionId: string, bend: number) => string;
};

/** The file as it will be uploaded. Throws if it is not a decoration. */
export function prepareDecoration(file: string): DecorationUpload {
  const ext = extname(file).toLowerCase();
  const type = TYPES[ext];
  if (!type) throw new Error(`${file}: a decoration must be one of ${DECORATION_EXTENSIONS.join(", ")}`);
  const bytes = readFileSync(file);
  if (bytes.byteLength > MAX_BYTES) throw new Error(`${file} is over 2 MB`);
  if (type.kind === "lottie") {
    const json = JSON.parse(bytes.toString("utf8")) as Record<string, unknown>;
    if (!("v" in json) || !Array.isArray(json.layers)) throw new Error(`${file} is not a Lottie animation`);
  }
  const hash = createHash("sha256").update(bytes).digest("hex").slice(0, 10);
  return { bytes, ...type, path: (sectionId, bend) => `${sectionId}/${bend}-${hash}${ext}` };
}

/** Puts `upload` at the bend, or takes the bend's decoration away when it is null. Returns what it did. */
export async function setDecoration(
  client: SupabaseClient,
  sectionId: string,
  bend: number,
  upload: DecorationUpload | null,
): Promise<string> {
  const { data: old, error: oldError } = await client
    .from("section_decorations")
    .select("storage_path")
    .eq("section_id", sectionId)
    .eq("bend", bend)
    .maybeSingle<{ storage_path: string }>();
  if (oldError) throw oldError;

  const path = upload ? upload.path(sectionId, bend) : null;
  if ((old?.storage_path ?? null) === path) return path ? `unchanged (${BUCKET}/${path})` : "empty, unchanged";

  let done: string;
  if (upload && path) {
    const { error: uploadError } = await client.storage
      .from(BUCKET)
      .upload(path, upload.bytes, { contentType: upload.mime, cacheControl: "31536000", upsert: true });
    if (uploadError) throw uploadError;

    const { error: upsertError } = await client
      .from("section_decorations")
      .upsert({ section_id: sectionId, bend, kind: upload.kind, storage_path: path });
    if (upsertError) throw upsertError;
    done = `→ ${BUCKET}/${path} (${upload.kind})`;
  } else {
    const { error: deleteError } = await client.from("section_decorations").delete().eq("section_id", sectionId).eq("bend", bend);
    if (deleteError) throw deleteError;
    done = "removed";
  }

  if (old) {
    const { error: removeError } = await client.storage.from(BUCKET).remove([old.storage_path]);
    if (removeError) done += ` (could not remove the old file ${old.storage_path}: ${removeError.message})`;
  }
  return done;
}
