/**
 * Gives every painting the description assets/map/painting-descriptions.json gives it.
 *
 *   npm run painting-description:sync -- --target local|remote
 *
 * painting-descriptions.json, edited by hand: painting title (as in the paintings table, case ignored) →
 * a few sentences about it in each language, or null for none. The player reads it once the painting is
 * revealed: in the map's viewer (a tap on the painting) and in the gallery.
 *
 *   { "Girl with a Pearl Earring": { "en": "Painted around 1665…", "tr": "1665 civarında…" }, "The Starry Night": null }
 *
 * A painting left out of the file keeps whatever descriptions it has; a listed one gets exactly the languages
 * listed (others are removed). Nothing is changed if a title, a language or a text is wrong.
 */
import { readFileSync } from "node:fs";
import { parseArgs } from "node:util";

import { connect, parseTarget } from "./lib/supabase-target.ts";

const CONFIG = "assets/map/painting-descriptions.json";
const LOCALE = /^[a-z]{2}(-[A-Z]{2})?$/;
const MAX_LENGTH = 2000;

const { values: args } = parseArgs({ options: { target: { type: "string", default: "local" } }, strict: true });

type Row = { id: string; title: string };
type Texts = Record<string, string>;

const key = (title: string) => title.trim().toLowerCase();

function readConfig(): Map<string, { title: string; texts: Texts | null }> {
  const config = JSON.parse(readFileSync(CONFIG, "utf8")) as unknown;
  if (!config || typeof config !== "object" || Array.isArray(config)) {
    throw new Error(`${CONFIG} must be an object: { "painting title": { "en": "text", "tr": "metin" } | null }`);
  }
  const wanted = new Map<string, { title: string; texts: Texts | null }>();
  for (const [title, value] of Object.entries(config)) {
    if (wanted.has(key(title))) throw new Error(`${CONFIG}: "${title}" is listed twice`);
    if (value === null) {
      wanted.set(key(title), { title, texts: null });
      continue;
    }
    if (typeof value !== "object" || Array.isArray(value)) throw new Error(`${CONFIG}: "${title}" must be { "en": "text", ... } or null`);
    const texts: Texts = {};
    for (const [locale, text] of Object.entries(value as Record<string, unknown>)) {
      if (!LOCALE.test(locale)) throw new Error(`${CONFIG}: "${title}": "${locale}" is not a language like "en" or "tr"`);
      if (typeof text !== "string" || text.trim() === "") throw new Error(`${CONFIG}: "${title}": the ${locale} text is empty`);
      if (text.trim().length > MAX_LENGTH) throw new Error(`${CONFIG}: "${title}": the ${locale} text is over ${MAX_LENGTH} characters`);
      texts[locale] = text.trim();
    }
    if (!texts.en) throw new Error(`${CONFIG}: "${title}" needs an "en" text (other languages fall back to it)`);
    wanted.set(key(title), { title, texts });
  }
  return wanted;
}

async function main(): Promise<void> {
  const wanted = readConfig();

  const { client } = connect(parseTarget(args.target));
  const { data, error } = await client.from("paintings").select("id, title").order("title").returns<Row[]>();
  if (error) throw error;
  const paintings = data ?? [];

  const known = new Set(paintings.map((p) => key(p.title)));
  const unknown = [...wanted.values()].filter(({ title }) => !known.has(key(title))).map(({ title }) => title);
  if (unknown.length > 0) {
    throw new Error(`${CONFIG}: no painting is called "${unknown.join('", "')}". The paintings: "${paintings.map((p) => p.title).join('", "')}"`);
  }

  for (const painting of paintings) {
    const entry = wanted.get(key(painting.title));
    if (!entry) {
      console.error(`${painting.title}: not in ${CONFIG}, left as it is`);
      continue;
    }
    const removed = await client.from("painting_descriptions").delete().eq("painting_id", painting.id);
    if (removed.error) throw removed.error;
    if (entry.texts) {
      const rows = Object.entries(entry.texts).map(([locale, description]) => ({ painting_id: painting.id, locale, description }));
      const inserted = await client.from("painting_descriptions").insert(rows);
      if (inserted.error) throw inserted.error;
      console.error(`${painting.title}: ${Object.entries(entry.texts).map(([locale, text]) => `${locale} ${text.length} characters`).join(", ")}`);
    } else {
      console.error(`${painting.title}: no description`);
    }
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
