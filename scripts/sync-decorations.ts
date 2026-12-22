/**
 * Gives every section the decorations assets/map/decorations.json names for its painting.
 *
 *   npm run decoration:sync -- --target local|remote
 *
 * decorations.json, edited by hand: painting title (case ignored) → { bend: file in assets/map }, or null.
 *
 *   { "Mona Lisa": { "0": "fig-palette.png", "3": "deco-cat.json" }, "The Kiss": null }
 *
 *   bend   0 = the first bend from the top (its empty side is on the right), 1 = the next (left)…
 *          3×3 has bends 0-3, 4×3 and 3×4 0-4, 4×4 0-6.
 *   file   .json (Lottie), .png, .webp or .gif, at most 2 MB.
 *
 * A listed painting's sections get exactly those decorations: a bend left out loses the one it had,
 * and null takes them all away. The map then puts a random figure or the wall there, as on any bend
 * without a decoration. A painting left out of the file keeps whatever decorations it has.
 * A title on no section of this map (local has fewer) is skipped. A file already uploaded is not
 * uploaded again, so the script can be run after every edit. Nothing is changed if a title, bend or
 * file is wrong. Nothing on a decoration may give the painting away.
 */
import { existsSync, readFileSync } from "node:fs";
import { parseArgs } from "node:util";

import { bendCount, prepareDecoration, setDecoration, type DecorationUpload } from "./lib/decoration.ts";
import { connect, parseTarget } from "./lib/supabase-target.ts";

const CONFIG = "assets/map/decorations.json";
const CATALOG = "assets/map/paintings.json";
const DIR = "assets/map";

const { values: args } = parseArgs({ options: { target: { type: "string", default: "local" } }, strict: true });

type Row = { id: string; order_index: number; grid_rows: number; grid_cols: number; paintings: { title: string } | null };
type Entry = { title: string; bends: Map<number, string> | null };

const key = (title: string) => title.trim().toLowerCase();

function readConfig(): Map<string, Entry> {
  const config = JSON.parse(readFileSync(CONFIG, "utf8")) as unknown;
  if (!config || typeof config !== "object" || Array.isArray(config)) {
    throw new Error(`${CONFIG} must be an object: { "painting title": { "0": "file.png" } | null }`);
  }
  const wanted = new Map<string, Entry>();
  for (const [title, value] of Object.entries(config)) {
    if (wanted.has(key(title))) throw new Error(`${CONFIG}: "${title}" is listed twice`);
    if (value === null) {
      wanted.set(key(title), { title, bends: null });
      continue;
    }
    if (typeof value !== "object" || Array.isArray(value)) throw new Error(`${CONFIG}: "${title}" must be { "bend": "file" } or null`);
    const bends = new Map<number, string>();
    for (const [bendKey, file] of Object.entries(value as Record<string, unknown>)) {
      const bend = Number(bendKey);
      if (!/^\d+$/.test(bendKey) || !Number.isInteger(bend)) throw new Error(`${CONFIG}: "${title}" has bend "${bendKey}", a bend is 0, 1, 2…`);
      if (typeof file !== "string") throw new Error(`${CONFIG}: "${title}" bend ${bend} must name a file in ${DIR}`);
      if (!existsSync(`${DIR}/${file}`)) throw new Error(`${CONFIG}: ${DIR}/${file} (for "${title}" bend ${bend}) does not exist`);
      bends.set(bend, file);
    }
    wanted.set(key(title), { title, bends });
  }
  return wanted;
}

async function main(): Promise<void> {
  const wanted = readConfig();

  const { client } = connect(parseTarget(args.target));
  const { data, error } = await client
    .from("sections")
    .select("id, order_index, grid_rows, grid_cols, paintings(title)")
    .order("order_index")
    .returns<Row[]>();
  if (error) throw error;
  const sections = data ?? [];

  // A title must be a painting: on this map, or in the catalog (then only on the other map).
  const onMap = new Set(sections.map((s) => key(s.paintings?.title ?? "")));
  const catalog = new Set((JSON.parse(readFileSync(CATALOG, "utf8")) as { title: string }[]).map((p) => key(p.title)));
  const unknown = [...wanted.values()].filter(({ title }) => !onMap.has(key(title)) && !catalog.has(key(title)));
  if (unknown.length > 0) {
    const titles = [...new Set(sections.map((s) => s.paintings?.title).filter(Boolean))].join('", "');
    throw new Error(`${CONFIG}: there is no painting "${unknown.map((e) => e.title).join('", "')}". The paintings on the map: "${titles}"`);
  }

  // Every bend must exist on every section showing its painting, and every file must be a decoration.
  const uploads = new Map<string, DecorationUpload>();
  for (const section of sections) {
    const entry = wanted.get(key(section.paintings?.title ?? ""));
    if (!entry?.bends) continue;
    const bends = bendCount(section.grid_rows * section.grid_cols);
    for (const [bend, file] of entry.bends) {
      if (bend >= bends) throw new Error(`${CONFIG}: "${entry.title}" is ${section.grid_rows}x${section.grid_cols}, its bends are 0-${bends - 1}, not ${bend}`);
      if (!uploads.has(file)) uploads.set(file, prepareDecoration(`${DIR}/${file}`));
    }
  }

  for (const { title } of wanted.values()) {
    if (!onMap.has(key(title))) console.error(`${title}: not on this map, skipped`);
  }

  for (const section of sections) {
    const title = section.paintings?.title ?? "?";
    const label = `${section.order_index}. ${title}`;
    const entry = wanted.get(key(title));
    if (!entry) {
      console.error(`${label}: not in ${CONFIG}, left as it is`);
      continue;
    }

    const { data: had, error: hadError } = await client
      .from("section_decorations")
      .select("bend")
      .eq("section_id", section.id)
      .returns<{ bend: number }[]>();
    if (hadError) throw hadError;

    const bends = entry.bends ?? new Map<number, string>();
    const gone = (had ?? []).map((d) => d.bend).filter((bend) => !bends.has(bend));
    for (const bend of gone) console.error(`${label} bend ${bend}: ${await setDecoration(client, section.id, bend, null)}`);
    for (const [bend, file] of [...bends].sort(([a], [b]) => a - b)) {
      console.error(`${label} bend ${bend}: ${file} ${await setDecoration(client, section.id, bend, uploads.get(file)!)}`);
    }
    if (gone.length === 0 && bends.size === 0) console.error(`${label}: no decorations`);
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
