/**
 * Gives every section the gate assets/map/gates.json names for its painting.
 *
 *   npm run gate:sync -- --target local|remote
 *
 * gates.json, edited by hand: painting title (as in the paintings table, case ignored) → gate file in
 * assets/map, or null for no gate. Every section showing that painting gets that gate.
 *
 *   { "Girl with a Pearl Earring": "section-louvre.png", "The Starry Night": null }
 *
 * A painting left out of the file keeps whatever gate it has. A file already uploaded is not uploaded
 * again, so the script can be run after every edit. Nothing is changed if a title or a file is wrong.
 */
import { existsSync, readFileSync } from "node:fs";
import { parseArgs } from "node:util";

import { prepareGate, setGate, type GateUpload } from "./lib/gate.ts";
import { connect, parseTarget } from "./lib/supabase-target.ts";

const CONFIG = "assets/map/gates.json";
const DIR = "assets/map";

const { values: args } = parseArgs({ options: { target: { type: "string", default: "local" } }, strict: true });

type Row = { id: string; order_index: number; paintings: { title: string } | null };

const key = (title: string) => title.trim().toLowerCase();

async function main(): Promise<void> {
  const config = JSON.parse(readFileSync(CONFIG, "utf8")) as unknown;
  if (!config || typeof config !== "object" || Array.isArray(config)) throw new Error(`${CONFIG} must be an object: { "painting title": "file.png" | null }`);
  const wanted = new Map<string, { title: string; file: string | null }>();
  for (const [title, file] of Object.entries(config)) {
    if (file !== null && typeof file !== "string") throw new Error(`${CONFIG}: "${title}" must name a file in ${DIR} or be null`);
    if (wanted.has(key(title))) throw new Error(`${CONFIG}: "${title}" is listed twice`);
    if (file !== null && !existsSync(`${DIR}/${file}`)) throw new Error(`${CONFIG}: ${DIR}/${file} (for "${title}") does not exist`);
    wanted.set(key(title), { title, file });
  }

  const { client } = connect(parseTarget(args.target));
  const { data, error } = await client.from("sections").select("id, order_index, paintings(title)").order("order_index").returns<Row[]>();
  if (error) throw error;
  const sections = data ?? [];

  const known = new Set(sections.map((s) => key(s.paintings?.title ?? "")));
  const unknown = [...wanted.values()].filter(({ title }) => !known.has(key(title))).map(({ title }) => title);
  if (unknown.length > 0) {
    const titles = [...new Set(sections.map((s) => s.paintings?.title).filter(Boolean))].join('", "');
    throw new Error(`${CONFIG}: no section shows "${unknown.join('", "')}". The paintings on the map: "${titles}"`);
  }

  const uploads = new Map<string, GateUpload>();
  for (const { file } of wanted.values()) if (file && !uploads.has(file)) uploads.set(file, await prepareGate(`${DIR}/${file}`));

  for (const section of sections) {
    const title = section.paintings?.title ?? "?";
    const entry = wanted.get(key(title));
    const label = `${section.order_index}. ${title}`;
    if (!entry) {
      console.error(`${label}: not in ${CONFIG}, left as it is`);
      continue;
    }
    const done = await setGate(client, section.id, entry.file ? uploads.get(entry.file)! : null);
    console.error(`${label}: ${entry.file ? `${entry.file} ` : ""}${done}`);
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
