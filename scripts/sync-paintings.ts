/**
 * Puts the paintings of assets/map/paintings.json on the map, one section each, in the file's order.
 *
 *   npm run painting:sync -- --target local|remote [--reslice]
 *
 * paintings.json, edited by hand: an array, the journey's order after the seed sections. Each entry:
 *
 *   {
 *     "slug": "mona-lisa",                 stable key: the painting's and section's ids and the cached image's name
 *     "title": "Mona Lisa",                English title: paintings.title, and the key in gates.json,
 *                                          section-names.json and painting-descriptions.json
 *     "artist": "Leonardo da Vinci",
 *     "year": "c. 1503–1519",
 *     "museum": "Louvre, Paris",
 *     "image": "Mona Lisa, by Leonardo da Vinci, from C2RMF retouched.jpg",   a Wikimedia Commons file
 *     "grid": "4x4",                       optional, rows x cols; see below
 *     "tr": { "title": "Mona Lisa", "artist": "Leonardo da Vinci" },          shown once revealed
 *     "answers": { "en": ["Mona Lisa", "La Gioconda"], "tr": ["Mona Lisa"], "fr": ["La Joconde"] }
 *   }
 *
 * For each entry:
 *   1. The painting row (ids are UUIDv5 of the slug), its display titles (en, tr) and its accepted answers
 *      (exactly the listed ones; an answer listed under two languages is kept once, under the first).
 *   2. A painting not on the map yet gets a section after the last one: grid from "grid", or else from the
 *      image's shape so tiles stay close to square: 3x3 when width/height is 0.8–1.25, 4x3 (rows x cols) when
 *      taller, 3x4 when wider. 16 tiles (4x4) only when the entry asks for it. Chapters as in the seed (type
 *      mix tactic, tactic, opening, famous_game; the last one final), final_bonus 50 / 75 / 100 for 9 / 12 / 16.
 *   3. A section without tiles (new, or a run that stopped half way), or every section with --reslice:
 *      the image is downloaded once from Wikimedia Commons (only if its licence is public domain or CC0) into
 *      scripts/data/paintings/<slug>.jpg, cut into tiles and uploaded (scripts/lib/slice.ts).
 *   4. A section is turned on (is_active) only once its tiles are up, so the map never shows an empty one.
 *
 * An existing section keeps its place and grid; a different "grid" in the file is only reported. The
 * script can be re-run after every edit. Gates, room names and descriptions have their own files and
 * scripts (gate:sync, section-name:sync, painting-description:sync).
 */
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { parseArgs } from "node:util";

import type { SupabaseClient } from "@supabase/supabase-js";
import sharp from "sharp";

import { slicePainting } from "./lib/slice.ts";
import { connect, parseTarget } from "./lib/supabase-target.ts";
import { uuidV5 } from "./lib/uuid.ts";

const CONFIG = "assets/map/paintings.json";
const CACHE = "scripts/data/paintings";
// Fixed namespace for UUIDv5 ids of catalogue paintings and their sections.
const UUID_NAMESPACE = "3b8f6d2a-5c4e-4e71-9f0a-7d2c1b9e8a64";
const COMMONS_API = "https://commons.wikimedia.org/w/api.php";
const USER_AGENT = "chess-gallery-content-script/1.0";
const FREE_LICENSES = new Set(["public domain", "cc0"]);
// Commons serves thumbnails at these widths; the slicer needs a long side of at least 1600 px.
const THUMB_WIDTHS = [960, 1280, 1920, 2560, 3840];
const MIN_LONG_SIDE = 1600;
const TILE_COUNTS = new Set([9, 12, 16]);
const FINAL_BONUS: Record<number, number> = { 9: 50, 12: 75, 16: 100 };
const LOCALE = /^[a-z]{2,3}$/;

const { values: args } = parseArgs({
  options: { target: { type: "string", default: "local" }, reslice: { type: "boolean", default: false } },
  strict: true,
});

type Entry = {
  slug: string;
  title: string;
  artist: string;
  year: string;
  museum: string;
  image: string;
  grid?: string;
  tr: { title: string; artist: string };
  answers: Record<string, string[]>;
};

type Section = { id: string; order_index: number; grid_rows: number; grid_cols: number; is_active: boolean; tile_version: number };

// --------------------------------------------------------------------------------------------------------------------
// The file
// --------------------------------------------------------------------------------------------------------------------
function text(value: unknown, where: string): string {
  if (typeof value !== "string" || value.trim() === "") throw new Error(`${CONFIG}: ${where} must be a non-empty string`);
  return value.trim();
}

function parseGrid(grid: string, where: string): { rows: number; cols: number } {
  const match = /^(\d+)x(\d+)$/.exec(grid);
  const rows = Number(match?.[1]);
  const cols = Number(match?.[2]);
  if (!match || !TILE_COUNTS.has(rows * cols) || rows > 4 || cols > 4) {
    throw new Error(`${CONFIG}: ${where} grid "${grid}" must be 3x3, 3x4, 4x3 or 4x4`);
  }
  return { rows, cols };
}

function readConfig(): Entry[] {
  const raw = JSON.parse(readFileSync(CONFIG, "utf8")) as unknown;
  if (!Array.isArray(raw)) throw new Error(`${CONFIG} must be an array of paintings`);
  const slugs = new Set<string>();
  const titles = new Set<string>();
  return raw.map((item: Record<string, unknown>, i) => {
    const where = `entry ${i + 1}`;
    const slug = text(item.slug, `${where} slug`);
    if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug)) throw new Error(`${CONFIG}: ${where} slug "${slug}" must be lower-case-with-dashes`);
    if (slugs.has(slug)) throw new Error(`${CONFIG}: slug "${slug}" is listed twice`);
    slugs.add(slug);
    const title = text(item.title, `${slug} title`);
    if (titles.has(title.toLowerCase())) throw new Error(`${CONFIG}: title "${title}" is listed twice`);
    titles.add(title.toLowerCase());
    if (item.grid !== undefined) parseGrid(text(item.grid, `${slug} grid`), slug);
    const tr = (item.tr ?? {}) as Record<string, unknown>;
    const answers = item.answers as Record<string, unknown> | undefined;
    if (!answers || typeof answers !== "object" || Array.isArray(answers)) throw new Error(`${CONFIG}: ${slug} answers must be { locale: [names] }`);
    const cleanAnswers: Record<string, string[]> = {};
    for (const [locale, list] of Object.entries(answers)) {
      if (!LOCALE.test(locale)) throw new Error(`${CONFIG}: ${slug} answers: "${locale}" is not a language code`);
      if (!Array.isArray(list) || list.length === 0) throw new Error(`${CONFIG}: ${slug} answers.${locale} must be a non-empty array`);
      cleanAnswers[locale] = list.map((answer, j) => {
        const value = text(answer, `${slug} answers.${locale}[${j}]`);
        if (value.length > 200) throw new Error(`${CONFIG}: ${slug} answer "${value}" is longer than 200 characters`);
        return value;
      });
    }
    if (!cleanAnswers.en || !cleanAnswers.tr) throw new Error(`${CONFIG}: ${slug} needs answers in en and tr`);
    return {
      slug,
      title,
      artist: text(item.artist, `${slug} artist`),
      year: text(item.year, `${slug} year`),
      museum: text(item.museum, `${slug} museum`),
      image: text(item.image, `${slug} image`).replace(/^File:/, ""),
      grid: item.grid === undefined ? undefined : (item.grid as string),
      tr: { title: text(tr.title, `${slug} tr.title`), artist: text(tr.artist, `${slug} tr.artist`) },
      answers: cleanAnswers,
    };
  });
}

/** Grid that keeps tiles closest to square; 4x4 only when asked for. */
function autoGrid(width: number, height: number): { rows: number; cols: number } {
  const ratio = width / height;
  if (ratio >= 0.8 && ratio <= 1.25) return { rows: 3, cols: 3 };
  return ratio < 0.8 ? { rows: 4, cols: 3 } : { rows: 3, cols: 4 };
}

// --------------------------------------------------------------------------------------------------------------------
// Wikimedia Commons
// --------------------------------------------------------------------------------------------------------------------
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function fetchPolitely(url: string): Promise<Response> {
  for (let attempt = 0; attempt < 6; attempt++) {
    const response = await fetch(url, { headers: { "User-Agent": USER_AGENT } });
    if (response.status !== 429 && response.status < 500) return response;
    await sleep(5000 * (attempt + 1));
  }
  throw new Error(`${url}: Wikimedia keeps refusing (rate limit); try again later`);
}

const commonsPage = (file: string) => `https://commons.wikimedia.org/wiki/File:${encodeURIComponent(file.replace(/ /g, "_"))}`;

/** Downloads the image (a thumbnail big enough for the slicer, or the original if smaller) unless cached. */
async function download(entry: Entry): Promise<string> {
  const path = `${CACHE}/${entry.slug}.jpg`;
  if (existsSync(path)) return path;

  const query = `${COMMONS_API}?action=query&format=json&formatversion=2&redirects=1&prop=imageinfo&iiprop=size|url|mime|extmetadata&iiextmetadatafilter=LicenseShortName&titles=${encodeURIComponent(`File:${entry.image}`)}`;
  const body = (await (await fetchPolitely(query)).json()) as {
    query?: { pages?: { title: string; imageinfo?: { width: number; height: number; url: string; mime: string; extmetadata?: { LicenseShortName?: { value: string } } }[] }[] };
  };
  const page = body.query?.pages?.[0];
  const info = page?.imageinfo?.[0];
  if (!page || !info) throw new Error(`${entry.slug}: Commons has no file "${entry.image}"`);
  // A redirect resolves to another file; thumbnails live under that file's name.
  const file = page.title.replace(/^File:/, "");
  if (file !== entry.image) console.error(`${entry.slug}: "${entry.image}" is now "${file}" on Commons; update ${CONFIG}`);
  const license = info.extmetadata?.LicenseShortName?.value ?? "?";
  if (!FREE_LICENSES.has(license.toLowerCase())) throw new Error(`${entry.slug}: licence of "${entry.image}" is "${license}", not public domain or CC0`);
  if (!/^image\/(jpeg|png|tiff|webp)$/.test(info.mime)) throw new Error(`${entry.slug}: "${entry.image}" is ${info.mime}, not an image the slicer reads`);
  if (Math.max(info.width, info.height) < MIN_LONG_SIDE) throw new Error(`${entry.slug}: "${entry.image}" is only ${info.width}x${info.height}`);

  // Narrowest standard thumbnail whose long side still reaches MIN_LONG_SIDE.
  const width = THUMB_WIDTHS.find((w) => Math.max(w, (w * info.height) / info.width) >= MIN_LONG_SIDE && w < info.width);
  let url = info.url;
  if (width !== undefined && !info.mime.endsWith("tiff")) {
    const name = file.replace(/ /g, "_");
    const md5 = createHash("md5").update(name, "utf8").digest("hex");
    url = `https://upload.wikimedia.org/wikipedia/commons/thumb/${md5[0]}/${md5.slice(0, 2)}/${encodeURIComponent(name)}/${width}px-${encodeURIComponent(name)}`;
  }

  await sleep(1000);
  const response = await fetchPolitely(url);
  if (!response.ok) throw new Error(`${entry.slug}: downloading ${url} gave HTTP ${response.status}`);
  const bytes = Buffer.from(await response.arrayBuffer());
  // Store as JPEG whatever Commons served, so the cache is uniform.
  mkdirSync(CACHE, { recursive: true });
  writeFileSync(path, await sharp(bytes).jpeg({ quality: 92 }).toBuffer());
  return path;
}

// --------------------------------------------------------------------------------------------------------------------
// Database
// --------------------------------------------------------------------------------------------------------------------
function check<T>(result: { data: T; error: { message: string } | null }, what: string): T {
  if (result.error) throw new Error(`${what}: ${result.error.message}`);
  return result.data;
}

async function upsertPainting(client: SupabaseClient, entry: Entry, paintingId: string): Promise<void> {
  const fields = {
    title: entry.title,
    artist: entry.artist,
    year: entry.year,
    museum: entry.museum,
    license: "Public domain",
    source_url: commonsPage(entry.image),
  };
  const existing = check(await client.from("paintings").select("id").eq("id", paintingId).maybeSingle(), `Reading ${entry.slug}`);
  if (existing) {
    check(await client.from("paintings").update(fields).eq("id", paintingId), `Updating ${entry.slug}`);
  } else {
    // storage_path, width and height are placeholders until the slicer sets them.
    check(
      await client.from("paintings").insert({ id: paintingId, ...fields, storage_path: `pending/${paintingId}`, width: 1, height: 1 }),
      `Adding ${entry.slug}`,
    );
  }

  check(
    await client.from("painting_titles").upsert(
      [
        { painting_id: paintingId, locale: "en", title: entry.title, artist_display: entry.artist },
        { painting_id: paintingId, locale: "tr", title: entry.tr.title, artist_display: entry.tr.artist },
      ],
      { onConflict: "painting_id,locale" },
    ),
    `Titles of ${entry.slug}`,
  );

  const wanted = new Map<string, string>();
  for (const [locale, list] of Object.entries(entry.answers)) for (const answer of list) if (!wanted.has(answer)) wanted.set(answer, locale);
  const current = check(
    await client.from("painting_answers").select("id, answer, locale").eq("painting_id", paintingId),
    `Reading answers of ${entry.slug}`,
  ) as { id: string; answer: string; locale: string }[];
  const stale = current.filter((row) => wanted.get(row.answer) !== row.locale).map((row) => row.id);
  if (stale.length > 0) check(await client.from("painting_answers").delete().in("id", stale), `Removing answers of ${entry.slug}`);
  const kept = new Set(current.filter((row) => wanted.get(row.answer) === row.locale).map((row) => row.answer));
  const missing = [...wanted].filter(([answer]) => !kept.has(answer)).map(([answer, locale]) => ({ painting_id: paintingId, answer, locale }));
  if (missing.length > 0) check(await client.from("painting_answers").insert(missing), `Adding answers of ${entry.slug}`);
}

async function createSection(client: SupabaseClient, entry: Entry, sectionId: string, paintingId: string, grid: { rows: number; cols: number }): Promise<Section> {
  const last = check(
    await client.from("sections").select("order_index").order("order_index", { ascending: false }).limit(1),
    "Reading the map",
  ) as { order_index: number }[];
  const tiles = grid.rows * grid.cols;
  const section: Section = {
    id: sectionId,
    order_index: (last[0]?.order_index ?? 0) + 1,
    grid_rows: grid.rows,
    grid_cols: grid.cols,
    is_active: false,
    tile_version: 0,
  };
  // Inactive until its tiles are up; the chapter check runs when it is turned on.
  check(
    await client.from("sections").insert({
      id: section.id,
      painting_id: paintingId,
      order_index: section.order_index,
      grid_rows: grid.rows,
      grid_cols: grid.cols,
      is_active: false,
      final_bonus: FINAL_BONUS[tiles],
    }),
    `Adding the section of ${entry.slug}`,
  );
  const types = ["famous_game", "tactic", "tactic", "opening"] as const;
  check(
    await client.from("chapters").insert(
      Array.from({ length: tiles }, (_, i) => ({ section_id: section.id, order_index: i + 1, type: types[(i + 1) % 4], is_final: i + 1 === tiles })),
    ),
    `Adding the chapters of ${entry.slug}`,
  );
  return section;
}

// --------------------------------------------------------------------------------------------------------------------
// Main
// --------------------------------------------------------------------------------------------------------------------
async function main(): Promise<void> {
  const entries = readConfig();
  const target = parseTarget(args.target);
  const { client } = connect(target);

  for (const entry of entries) {
    const paintingId = uuidV5(`painting:${entry.slug}`, UUID_NAMESPACE);
    const sectionId = uuidV5(`section:${entry.slug}`, UUID_NAMESPACE);
    await upsertPainting(client, entry, paintingId);

    let section = check(
      await client.from("sections").select("id, order_index, grid_rows, grid_cols, is_active, tile_version").eq("painting_id", paintingId).maybeSingle(),
      `Reading the section of ${entry.slug}`,
    ) as Section | null;

    let image: string | null = null;
    if (!section) {
      image = await download(entry);
      const meta = await sharp(image).metadata();
      const grid = entry.grid ? parseGrid(entry.grid, entry.slug) : autoGrid(meta.width!, meta.height!);
      section = await createSection(client, entry, sectionId, paintingId, grid);
      console.error(`${section.order_index}. ${entry.title}: new section, ${grid.rows}x${grid.cols}`);
    } else if (entry.grid) {
      const grid = parseGrid(entry.grid, entry.slug);
      if (grid.rows !== section.grid_rows || grid.cols !== section.grid_cols) {
        console.error(`${section.order_index}. ${entry.title}: the file asks for ${entry.grid}, the section stays ${section.grid_rows}x${section.grid_cols}`);
      }
    }

    if (section.tile_version === 0 || args.reslice) {
      image ??= await download(entry);
      const { width, height, version } = await slicePainting(client, { image, sectionId: section.id });
      console.error(`${section.order_index}. ${entry.title}: tiles v${version} (${section.grid_rows}x${section.grid_cols}, ${width}x${height})`);
    }

    if (!section.is_active) {
      check(await client.from("sections").update({ is_active: true }).eq("id", section.id), `Turning on ${entry.slug}`);
      console.error(`${section.order_index}. ${entry.title}: on the map`);
    }
  }
  console.error(`${entries.length} paintings in ${CONFIG} are on the ${target} map.`);
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
