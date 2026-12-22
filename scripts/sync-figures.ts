/**
 * Uploads the map's figures: every file of assets/map/right-left goes to the cloud, and a figure whose
 * file is gone from the folder is taken off the map.
 *
 *   npm run figure:sync -- --target local|remote
 *
 * A figure is a picture on a transparent ground, of any proportions: .png, .webp or .gif (an image, WebP
 * and GIF may move) or .json (a Lottie animation). At most 2 MB; keep the longest side at 480 px (the
 * largest hollow, 160 pt, at @3x). Its name says the side of the screen it is drawn for:
 *   …_right  only in a hollow on the right of the route
 *   …_left   only on the left
 *   …_mix    on either side
 * The map puts them at random in the hollows that have no decoration of their own (decorations.json):
 * one per section, two from 15 steps. Nothing on a figure may give a painting away.
 *
 * The files go to the public decorations bucket at figures/{name}-{hash}.{ext}: a changed file gets a
 * new path, so devices never show a cached old one. A file already uploaded is not uploaded again, so
 * the script can be run after every change to the folder.
 */
import { createHash } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { basename, extname } from "node:path";
import { parseArgs } from "node:util";

import sharp from "sharp";

import { connect, parseTarget } from "./lib/supabase-target.ts";

const DIR = "assets/map/right-left";
const BUCKET = "decorations";
const MAX_BYTES = 2 * 1024 * 1024;
const TYPES: Record<string, { kind: "lottie" | "image"; mime: string }> = {
  ".json": { kind: "lottie", mime: "application/json" },
  ".png": { kind: "image", mime: "image/png" },
  ".webp": { kind: "image", mime: "image/webp" },
  ".gif": { kind: "image", mime: "image/gif" },
};

const { values: args } = parseArgs({ options: { target: { type: "string", default: "local" } }, strict: true });

type Side = "left" | "right" | "any";
type Figure = { file: string; path: string; kind: "lottie" | "image"; mime: string; side: Side; aspect: number; bytes: Buffer };

const SIDES: Record<string, Side> = { right: "right", left: "left", mix: "any" };

/** Every file of the folder, checked before anything is changed. */
async function readFigures(): Promise<Figure[]> {
  const figures: Figure[] = [];
  for (const file of readdirSync(DIR).filter((name) => !name.startsWith(".")).sort()) {
    const ext = extname(file).toLowerCase();
    const type = TYPES[ext];
    if (!type) throw new Error(`${DIR}/${file}: a figure must be one of ${Object.keys(TYPES).join(", ")}`);
    const bytes = readFileSync(`${DIR}/${file}`);
    if (bytes.byteLength > MAX_BYTES) throw new Error(`${DIR}/${file} is over 2 MB`);
    let width: number | undefined;
    let height: number | undefined;
    if (type.kind === "lottie") {
      const json = JSON.parse(bytes.toString("utf8")) as Record<string, unknown>;
      if (!("v" in json) || !Array.isArray(json.layers)) throw new Error(`${DIR}/${file} is not a Lottie animation`);
      width = Number(json.w);
      height = Number(json.h);
    } else {
      ({ width, height } = await sharp(bytes).metadata());
    }
    if (!width || !height) throw new Error(`could not read the size of ${DIR}/${file}`);
    const aspect = Math.round((height / width) * 10000) / 10000;
    if (aspect > 4 || aspect < 0.25) throw new Error(`${DIR}/${file} is more than 4 times as long as it is wide`);
    const stem = basename(file, extname(file));
    const suffix = /_([a-z]+)$/i.exec(stem)?.[1]?.toLowerCase() ?? "";
    const side = Object.hasOwn(SIDES, suffix) ? SIDES[suffix] : undefined;
    if (!side) throw new Error(`${DIR}/${file}: the name must end in _right, _left or _mix`);
    const name = stem.toLowerCase().replace(/[^a-z0-9-]+/g, "-");
    const hash = createHash("sha256").update(bytes).digest("hex").slice(0, 10);
    figures.push({ file, path: `figures/${name}-${hash}${ext}`, ...type, side, aspect, bytes });
  }
  return figures;
}

async function main(): Promise<void> {
  const figures = await readFigures();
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
    const { error: insertError } = await client.from("map_figures").insert({ storage_path: figure.path, kind: figure.kind, side: figure.side, aspect: figure.aspect });
    if (insertError) throw insertError;
    console.error(`${figure.file}: → ${BUCKET}/${figure.path} (${figure.side}, height/width ${figure.aspect})`);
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
