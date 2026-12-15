/**
 * A section's gate (specs/013-dark-map): a full-width picture under its first step on the map.
 * Used by `npm run gate:set` (one section by hand) and `npm run gate:sync` (assets/map/gates.json).
 *
 * The file goes to the public decorations bucket at {section_id}/gate-{hash}.{ext}: a new file gets
 * a new path, so devices never show a cached old one. The older file is then removed.
 */
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { extname } from "node:path";

import type { SupabaseClient } from "@supabase/supabase-js";
import sharp from "sharp";

const BUCKET = "decorations";
const MAX_BYTES = 2 * 1024 * 1024;
/** An SVG becomes a PNG this wide: the widest phone screen at @3x. */
const GATE_WIDTH = 1290;
const TYPES: Record<string, { kind: "lottie" | "image"; mime: string }> = {
  ".json": { kind: "lottie", mime: "application/json" },
  ".png": { kind: "image", mime: "image/png" },
  ".webp": { kind: "image", mime: "image/webp" },
  ".gif": { kind: "image", mime: "image/gif" },
};

export type GateUpload = { bytes: Buffer; ext: string; aspect: number; path: (sectionId: string) => string };

/** The file as it will be uploaded, with its height / width and the path it will have. */
export async function prepareGate(file: string): Promise<GateUpload> {
  let ext = extname(file).toLowerCase();
  let bytes = readFileSync(file);

  if (ext === ".svg") {
    bytes = await sharp(bytes, { density: 300 }).resize({ width: GATE_WIDTH }).png().toBuffer();
    ext = ".png";
  }
  const type = TYPES[ext];
  if (!type) throw new Error(`${file}: a gate must be one of .svg, ${Object.keys(TYPES).join(", ")}`);
  if (bytes.byteLength > MAX_BYTES) throw new Error(`${file} is over 2 MB`);

  let width: number | undefined;
  let height: number | undefined;
  if (type.kind === "lottie") {
    const json = JSON.parse(bytes.toString("utf8")) as Record<string, unknown>;
    if (!("v" in json) || !Array.isArray(json.layers)) throw new Error(`${file} is not a Lottie animation`);
    width = Number(json.w);
    height = Number(json.h);
  } else {
    ({ width, height } = await sharp(bytes).metadata());
  }
  if (!width || !height) throw new Error(`could not read the size of ${file}`);
  const aspect = Math.round((height / width) * 10000) / 10000;
  if (aspect > 4) throw new Error(`${file} is more than 4 times as tall as it is wide`);
  const hash = createHash("sha256").update(bytes).digest("hex").slice(0, 10);
  return { bytes, ext, aspect, path: (sectionId) => `${sectionId}/gate-${hash}${ext}` };
}

/** Puts `upload` as the section's gate, or takes the gate away when it is null. Returns what it did. */
export async function setGate(client: SupabaseClient, sectionId: string, upload: GateUpload | null): Promise<string> {
  const { data: old, error: oldError } = await client
    .from("section_gates")
    .select("storage_path")
    .eq("section_id", sectionId)
    .maybeSingle<{ storage_path: string }>();
  if (oldError) throw oldError;

  const path = upload ? upload.path(sectionId) : null;
  if ((old?.storage_path ?? null) === path) return path ? `unchanged (${BUCKET}/${path})` : "no gate, unchanged";

  let done: string;
  if (upload && path) {
    const type = TYPES[upload.ext]!;
    const { error: uploadError } = await client.storage
      .from(BUCKET)
      .upload(path, upload.bytes, { contentType: type.mime, cacheControl: "31536000", upsert: true });
    if (uploadError) throw uploadError;

    const { error: upsertError } = await client
      .from("section_gates")
      .upsert({ section_id: sectionId, kind: type.kind, storage_path: path, aspect: upload.aspect });
    if (upsertError) throw upsertError;
    done = `→ ${BUCKET}/${path} (${type.kind}, height/width ${upload.aspect})`;
  } else {
    const { error: deleteError } = await client.from("section_gates").delete().eq("section_id", sectionId);
    if (deleteError) throw deleteError;
    done = "gate removed";
  }

  if (old) {
    const { error: removeError } = await client.storage.from(BUCKET).remove([old.storage_path]);
    if (removeError) done += ` (could not remove the old file ${old.storage_path}: ${removeError.message})`;
  }
  return done;
}
