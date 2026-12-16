/**
 * Uploads the map's figures: every assets/map/fig-* file goes to the cloud, and a figure whose file is
 * gone from the folder is taken off the map.
 *
 *   npm run figure:sync -- --target local|remote
 *
 * A figure is a square picture, the figure on a transparent ground: .png, .webp or .gif (an image,
 * WebP and GIF may move) or .json (a Lottie animation). At most 2 MB. The map puts them at random in the
 * hollows of the route that have no decoration of their own (npm run decoration:set): one per section,
 * two from 15 steps. Nothing on a figure may give a painting away.
 *
 * The files go to the public decorations bucket at figures/{name}-{hash}.{ext}: a changed file gets a
 * new path, so devices never show a cached old one. A file already uploaded is not uploaded again, so
 * the script can be run after every change to the folder.
 */
import { createHash } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { basename, extname } from "node:path";
import { parseArgs } from "node:util";

import { connect, parseTarget } from "./lib/supabase-target.ts";

const DIR = "assets/map";
const BUCKET = "decorations";
const MAX_BYTES = 2 * 1024 * 1024;
const TYPES: Record<string, { kind: "lottie" | "image"; mime: string }> = {
  ".json": { kind: "lottie", mime: "application/json" },
  ".png": { kind: "image", mime: "image/png" },
  ".webp": { kind: "image", mime: "image/webp" },
  ".gif": { kind: "image", mime: "image/gif" },
};

const { values: args } = parseArgs({ options: { target: { type: "string", default: "local" } }, strict: true });

type Figure = { file: string; path: string; kind: "lottie" | "image"; mime: string; bytes: Buffer };

/** Every fig-* file of the folder, checked before anything is changed. */
function readFigures(): Figure[] {
  const figures: Figure[] = [];
  for (const file of readdirSync(DIR).filter((name) => name.startsWith("fig-")).sort()) {
    const ext = extname(file).toLowerCase();
    const type = TYPES[ext];
    if (!type) throw new Error(`${DIR}/${file}: a figure must be one of ${Object.keys(TYPES).join(", ")}`);
    const bytes = readFileSync(`${DIR}/${file}`);
    if (bytes.byteLength > MAX_BYTES) throw new Error(`${DIR}/${file} is over 2 MB`);
    if (type.kind === "lottie") {
      const json = JSON.parse(bytes.toString("utf8")) as Record<string, unknown>;
      if (!("v" in json) || !Array.isArray(json.layers)) throw new Error(`${DIR}/${file} is not a Lottie animation`);
    }
    const name = basename(file, extname(file)).slice("fig-".length).toLowerCase().replace(/[^a-z0-9-]+/g, "-");
    const hash = createHash("sha256").update(bytes).digest("hex").slice(0, 10);
    figures.push({ file, path: `figures/${name}-${hash}${ext}`, ...type, bytes });
  }
  return figures;
}

async function main(): Promise<void> {
  const figures = readFigures();
  const { client } = connect(parseTarget(args.target));

  const { data, error } = await client.from("map_figures").select("storage_path");
  if (error) throw error;
  const existing = new Set((data ?? []).map((row: { storage_path: string }) => row.storage_path));
  const wanted = new Set(figures.map((figure) => figure.path));

  for (const figure of figures) {
    if (existing.has(figure.path)) {
      console.error(`${figure.file}: already there`);
      continue;
    }
    const { error: uploadError } = await client.storage
      .from(BUCKET)
      .upload(figure.path, figure.bytes, { contentType: figure.mime, cacheControl: "31536000", upsert: true });
    if (uploadError) throw uploadError;
    const { error: insertError } = await client.from("map_figures").insert({ storage_path: figure.path, kind: figure.kind });
    if (insertError) throw insertError;
    console.error(`${figure.file}: → ${BUCKET}/${figure.path}`);
  }

  const gone = [...existing].filter((path) => !wanted.has(path));
  if (gone.length > 0) {
    const { error: deleteError } = await client.from("map_figures").delete().in("storage_path", gone);
    if (deleteError) throw deleteError;
    const { error: removeError } = await client.storage.from(BUCKET).remove(gone);
    if (removeError) console.error(`could not remove the old files: ${removeError.message}`);
    for (const path of gone) console.error(`${path}: taken off the map`);
  }
  console.error(`${figures.length} figure(s) on the map`);
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
