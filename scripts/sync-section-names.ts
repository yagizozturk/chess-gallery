/**
 * Gives every section the name assets/map/section-names.json gives its painting.
 *
 *   npm run section-name:sync -- --target local|remote
 *
 * section-names.json, edited by hand: painting title (as in the paintings table, case ignored) → the
 * section's name in each language, or null for no name. The map shows it at the line where the section
 * starts ("SECTION 2 · The Grand Gallery"). Name the room, not the painting: the name must not give it away.
 *
 *   { "Girl with a Pearl Earring": { "en": "The Grand Gallery", "tr": "Büyük Galeri" }, "The Starry Night": null }
 *
 * A painting left out of the file keeps whatever names it has; a listed one gets exactly the languages
 * listed (others are removed). Nothing is changed if a title, a language or a name is wrong.
 */
import { readFileSync } from "node:fs";
import { parseArgs } from "node:util";

import { connect, parseTarget } from "./lib/supabase-target.ts";

const CONFIG = "assets/map/section-names.json";
const LOCALE = /^[a-z]{2}(-[A-Z]{2})?$/;
const MAX_LENGTH = 60;

const { values: args } = parseArgs({ options: { target: { type: "string", default: "local" } }, strict: true });

type Row = { id: string; order_index: number; paintings: { title: string } | null };
type Names = Record<string, string>;

const key = (title: string) => title.trim().toLowerCase();

function readConfig(): Map<string, { title: string; names: Names | null }> {
  const config = JSON.parse(readFileSync(CONFIG, "utf8")) as unknown;
  if (!config || typeof config !== "object" || Array.isArray(config)) {
    throw new Error(`${CONFIG} must be an object: { "painting title": { "en": "name", "tr": "ad" } | null }`);
  }
  const wanted = new Map<string, { title: string; names: Names | null }>();
  for (const [title, value] of Object.entries(config)) {
    if (wanted.has(key(title))) throw new Error(`${CONFIG}: "${title}" is listed twice`);
    if (value === null) {
      wanted.set(key(title), { title, names: null });
      continue;
    }
    if (typeof value !== "object" || Array.isArray(value)) throw new Error(`${CONFIG}: "${title}" must be { "en": "name", ... } or null`);
    const names: Names = {};
    for (const [locale, name] of Object.entries(value as Record<string, unknown>)) {
      if (!LOCALE.test(locale)) throw new Error(`${CONFIG}: "${title}": "${locale}" is not a language like "en" or "tr"`);
      if (typeof name !== "string" || name.trim() === "") throw new Error(`${CONFIG}: "${title}": the ${locale} name is empty`);
      if (name.trim().length > MAX_LENGTH) throw new Error(`${CONFIG}: "${title}": the ${locale} name is over ${MAX_LENGTH} characters`);
      names[locale] = name.trim();
    }
    if (!names.en) throw new Error(`${CONFIG}: "${title}" needs an "en" name (other languages fall back to it)`);
    wanted.set(key(title), { title, names });
  }
  return wanted;
}

async function main(): Promise<void> {
  const wanted = readConfig();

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

  for (const section of sections) {
    const title = section.paintings?.title ?? "?";
    const entry = wanted.get(key(title));
    const label = `${section.order_index}. ${title}`;
    if (!entry) {
      console.error(`${label}: not in ${CONFIG}, left as it is`);
      continue;
    }
    const removed = await client.from("section_names").delete().eq("section_id", section.id);
    if (removed.error) throw removed.error;
    if (entry.names) {
      const rows = Object.entries(entry.names).map(([locale, name]) => ({ section_id: section.id, locale, name }));
      const inserted = await client.from("section_names").insert(rows);
      if (inserted.error) throw inserted.error;
      console.error(`${label}: ${Object.entries(entry.names).map(([locale, name]) => `${locale} "${name}"`).join(", ")}`);
    } else {
      console.error(`${label}: no name`);
    }
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
