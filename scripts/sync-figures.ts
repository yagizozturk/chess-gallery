/**
 * Uploads the map's figures: every file of assets/map/right-left goes to the cloud, and every sky motif
 * of assets/map/fix-sky; a figure whose file is gone from its folder is taken off the map. The
 * right-left folder is gone for now (2026-12-24): without it, only the skies are on the map.
 *
 *   npm run figure:sync -- --target local|remote
 *
 * A figure is a picture on a transparent ground, of any proportions: .png, .webp or .gif (an image, WebP
 * and GIF may move) or .json (a Lottie animation). At most 2 MB; keep the longest side at 660 px (the
 * largest figure, 220 pt, at @3x). Its transparency gives its silhouette (shape, SHAPE_GRID cells a
 * side): the map fits the drawn part beside the route, not the whole box, so leave empty corners empty. Its name says the side of the screen it is drawn for:
 *   …_right  only in a hollow on the right of the route
 *   …_left   only on the left
 *   …_mix    on either side
 * The map puts them at random in the hollows that have no decoration of their own (decorations.json):
 * with the decorations, 65% of a section's hollows hold a picture (FIGURE_SHARE in figure-places.ts).
 * Every hollow left gets a sky motif (a moon, clouds…: quiet, in the wall's colours) from
 * assets/map/fix-sky (role 'sky', on either side, no suffix needed; up to MAX_SKY in map-rows.ts). Nothing on a figure may give a painting away: a figure that looks
 * like a painting is kept out of its sections with assets/map/figure-exclusions.json, edited by hand
 * (file name → painting titles, case ignored):
 *
 *   { "Van-Gogh-ve-At_left.png": ["The Starry Night"] }
 *
 * A title on no painting of this database (local has fewer) is skipped.
 *
 * The files go to the public decorations bucket at figures/{name}-{hash}.{ext} (skies at
 * figures/sky/{name}-{hash}.{ext}): a changed file gets a
 * new path, so devices never show a cached old one. A file already uploaded is not uploaded again, so
 * the script can be run after every change to the folder.
 */
import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { basename, extname } from "node:path";
import { parseArgs } from "node:util";

import sharp from "sharp";

import { connect, parseTarget } from "./lib/supabase-target.ts";

const DIR = "assets/map/right-left";
const SKY_DIR = "assets/map/fix-sky";
const EXCLUSIONS = "assets/map/figure-exclusions.json";
const CATALOG = "assets/map/paintings.json";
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
type Role = "figure" | "sky";
type Figure = { file: string; path: string; role: Role; kind: "lottie" | "image"; mime: string; side: Side; aspect: number; shape: string | null; bytes: Buffer };

/** The silhouette's grid: this many cells across and down, whatever the picture's proportions. */
const SHAPE_GRID = 16;
/** A pixel this opaque is drawn… */
const SHAPE_ALPHA = 40;
/** …and a cell with this many drawn pixels is, so a stray speck leaves it empty. */
const SHAPE_PIXELS = 3;

/** The picture's silhouette: rows from the top joined by '/', 0 empty and 1 drawn (map_figures.shape). */
async function readShape(bytes: Buffer): Promise<string> {
  const { data, info } = await sharp(bytes).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const counts = Array.from({ length: SHAPE_GRID }, () => new Array<number>(SHAPE_GRID).fill(0));
  for (let y = 0; y < info.height; y++) {
    const row = counts[Math.floor((y * SHAPE_GRID) / info.height)]!;
    for (let x = 0; x < info.width; x++) {
      if (data[(y * info.width + x) * info.channels + info.channels - 1]! >= SHAPE_ALPHA) row[Math.floor((x * SHAPE_GRID) / info.width)]!++;
    }
  }
  const shape = counts.map((row) => row.map((count) => (count >= SHAPE_PIXELS ? "1" : "0")).join("")).join("/");
  if (!shape.includes("1")) throw new Error("the picture is empty");
  return shape;
}

const SIDES: Record<string, Side> = { right: "right", left: "left", mix: "any" };

/** Every file of a folder, checked before anything is changed; none without the folder (no figures: only skies). */
async function readFigures(dir: string, role: Role): Promise<Figure[]> {
  const figures: Figure[] = [];
  if (!existsSync(dir)) return figures;
  for (const file of readdirSync(dir).filter((name) => !name.startsWith(".")).sort()) {
    const ext = extname(file).toLowerCase();
    const type = TYPES[ext];
    if (!type) throw new Error(`${dir}/${file}: a figure must be one of ${Object.keys(TYPES).join(", ")}`);
    const bytes = readFileSync(`${dir}/${file}`);
    if (bytes.byteLength > MAX_BYTES) throw new Error(`${dir}/${file} is over 2 MB`);
    let width: number | undefined;
    let height: number | undefined;
    let shape: string | null = null;
    if (type.kind === "lottie") {
      const json = JSON.parse(bytes.toString("utf8")) as Record<string, unknown>;
      if (!("v" in json) || !Array.isArray(json.layers)) throw new Error(`${dir}/${file} is not a Lottie animation`);
      width = Number(json.w);
      height = Number(json.h);
    } else {
      ({ width, height } = await sharp(bytes).metadata());
      shape = await readShape(bytes).catch((error: Error) => {
        throw new Error(`${dir}/${file}: ${error.message}`);
      });
    }
    if (!width || !height) throw new Error(`could not read the size of ${dir}/${file}`);
    const aspect = Math.round((height / width) * 10000) / 10000;
    if (aspect > 4 || aspect < 0.25) throw new Error(`${dir}/${file} is more than 4 times as long as it is wide`);
    const stem = basename(file, extname(file));
    const suffix = /_([a-z]+)$/i.exec(stem)?.[1]?.toLowerCase() ?? "";
    // A sky stands on either side.
    const side = role === "sky" ? "any" : Object.hasOwn(SIDES, suffix) ? SIDES[suffix] : undefined;
    if (!side) throw new Error(`${dir}/${file}: the name must end in _right, _left or _mix`);
    const name = stem.toLowerCase().replace(/[^a-z0-9-]+/g, "-");
    const hash = createHash("sha256").update(bytes).digest("hex").slice(0, 10);
    const folder = role === "sky" ? "figures/sky" : "figures";
    figures.push({ file, path: `${folder}/${name}-${hash}${ext}`, role, ...type, side, aspect, shape, bytes });
  }
  return figures;
}

/** figure-exclusions.json: file name → painting titles, checked against the folder. */
function readExclusions(figures: Figure[]): Map<string, string[]> {
  const config = JSON.parse(readFileSync(EXCLUSIONS, "utf8")) as unknown;
  if (!config || typeof config !== "object" || Array.isArray(config)) throw new Error(`${EXCLUSIONS} must be an object: { "file.png": ["painting title"] }`);
  const files = new Set(figures.map((figure) => figure.file));
  const out = new Map<string, string[]>();
  for (const [file, titles] of Object.entries(config)) {
    if (!files.has(file)) throw new Error(`${EXCLUSIONS}: there is no ${DIR}/${file} or ${SKY_DIR}/${file}`);
    if (!Array.isArray(titles) || !titles.every((title) => typeof title === "string")) throw new Error(`${EXCLUSIONS}: "${file}" must list painting titles`);
    out.set(file, titles);
  }
  return out;
}

const key = (title: string) => title.trim().toLowerCase();

async function main(): Promise<void> {
  const figures = [...(await readFigures(DIR, "figure")), ...(await readFigures(SKY_DIR, "sky"))];
  const names = figures.map((figure) => figure.file);
  const twice = names.find((file, i) => names.indexOf(file) !== i);
  if (twice) throw new Error(`${twice} is in both ${DIR} and ${SKY_DIR}`);
  const exclusions = readExclusions(figures);
  const { client } = connect(parseTarget(args.target));

  // The paintings each figure keeps away from, by id. A title must be a painting of this database or of the catalog.
  const { data: paintings, error: paintingsError } = await client.from("paintings").select("id, title").returns<{ id: string; title: string }[]>();
  if (paintingsError) throw paintingsError;
  const paintingIds = new Map((paintings ?? []).map((p) => [key(p.title), p.id]));
  const catalog = new Set((JSON.parse(readFileSync(CATALOG, "utf8")) as { title: string }[]).map((p) => key(p.title)));
  const notWith = new Map<string, string[]>();
  for (const [file, titles] of exclusions) {
    const ids: string[] = [];
    for (const title of titles) {
      const id = paintingIds.get(key(title));
      if (id) ids.push(id);
      else if (catalog.has(key(title))) console.error(`${file}: "${title}" is not in this database, skipped`);
      else throw new Error(`${EXCLUSIONS}: there is no painting "${title}" (for ${file})`);
    }
    notWith.set(file, ids.sort());
  }

  const { data, error } = await client.from("map_figures").select("storage_path");
  if (error) throw error;
  const existing = new Set((data ?? []).map((row: { storage_path: string }) => row.storage_path));
  const wanted = new Set(figures.map((figure) => figure.path));

  for (const figure of figures) {
    const keepAway = notWith.get(figure.file) ?? [];
    if (existing.has(figure.path)) {
      const { error: updateError } = await client.from("map_figures").update({ not_with_paintings: keepAway, shape: figure.shape, role: figure.role }).eq("storage_path", figure.path);
      if (updateError) throw updateError;
      console.error(`${figure.file}: already there${keepAway.length > 0 ? `, kept out of ${keepAway.length} painting(s)` : ""}`);
      continue;
    }
    const { error: uploadError } = await client.storage
      .from(BUCKET)
      .upload(figure.path, figure.bytes, { contentType: figure.mime, cacheControl: "31536000", upsert: true });
    if (uploadError) throw uploadError;
    const { error: insertError } = await client.from("map_figures").insert({ storage_path: figure.path, kind: figure.kind, side: figure.side, aspect: figure.aspect, shape: figure.shape, role: figure.role, not_with_paintings: keepAway });
    if (insertError) throw insertError;
    console.error(`${figure.file}: → ${BUCKET}/${figure.path} (${figure.side}, height/width ${figure.aspect}${keepAway.length > 0 ? `, kept out of ${keepAway.length} painting(s)` : ""})`);
  }

  const gone = [...existing].filter((path) => !wanted.has(path));
  if (gone.length > 0) {
    const { error: deleteError } = await client.from("map_figures").delete().in("storage_path", gone);
    if (deleteError) throw deleteError;
    const { error: removeError } = await client.storage.from(BUCKET).remove(gone);
    if (removeError) console.error(`could not remove the old files: ${removeError.message}`);
    for (const path of gone) console.error(`${path}: taken off the map`);
  }
  const skies = figures.filter((figure) => figure.role === "sky").length;
  console.error(`${figures.length - skies} figure(s) and ${skies} sky motif(s) on the map`);
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
