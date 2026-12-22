/**
 * Gives every painting the facts assets/map/painting-facts.json gives it (specs/032-painting-screens).
 *
 *   npm run painting-fact:sync -- --target local|remote
 *
 * painting-facts.json, edited by hand: painting title (as in the paintings table, case ignored) → two or
 * three facts in each language, or null for none. A fact is { kind, heading, body }: kind is look, story,
 * technique or matters (its place in art history; every painting needs a "look" and a "matters"). The
 * database keeps them in the listed order; the kind picks the icon on the card. The rules: src/features/painting/fact-rules.ts.
 *
 *   { "The Starry Night": { "en": [{ "kind": "look", "heading": "…", "body": "…" }, …], "tr": [ … ] }, "Mona Lisa": null }
 *
 * A painting left out of the file keeps whatever facts it has; a listed one gets exactly the languages
 * listed (others are removed). Nothing is changed if any painting breaks a rule or is unknown.
 */
import { readFileSync } from "node:fs";
import { parseArgs } from "node:util";

import { entryProblems, type FactEntry, type PaintingFactsEntry } from "../src/features/painting/fact-rules.ts";
import { connect, parseTarget } from "./lib/supabase-target.ts";

const CONFIG = "assets/map/painting-facts.json";

const { values: args } = parseArgs({ options: { target: { type: "string", default: "local" } }, strict: true });

type Row = { id: string; title: string };

const key = (title: string) => title.trim().toLowerCase();

function readConfig(): Map<string, { title: string; facts: PaintingFactsEntry }> {
  const config = JSON.parse(readFileSync(CONFIG, "utf8")) as unknown;
  if (!config || typeof config !== "object" || Array.isArray(config)) {
    throw new Error(`${CONFIG} must be an object: { "painting title": { "en": [facts], "tr": [facts] } | null }`);
  }
  const wanted = new Map<string, { title: string; facts: PaintingFactsEntry }>();
  const problems: string[] = [];
  for (const [title, value] of Object.entries(config)) {
    if (wanted.has(key(title))) problems.push(`"${title}" is listed twice`);
    for (const problem of entryProblems(value)) problems.push(`"${title}": ${problem}`);
    wanted.set(key(title), { title, facts: value as PaintingFactsEntry });
  }
  if (problems.length > 0) throw new Error(`${CONFIG}:\n  ${problems.join("\n  ")}`);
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
    const removed = await client.from("painting_facts").delete().eq("painting_id", painting.id);
    if (removed.error) throw removed.error;
    if (!entry.facts) {
      console.error(`${painting.title}: no facts`);
      continue;
    }
    const rows = Object.entries(entry.facts).flatMap(([locale, facts]: [string, FactEntry[]]) =>
      facts.map((fact, index) => ({ painting_id: painting.id, locale, position: index + 1, kind: fact.kind, heading: fact.heading.trim(), body: fact.body.trim() })),
    );
    const inserted = await client.from("painting_facts").insert(rows);
    if (inserted.error) throw inserted.error;
    console.error(`${painting.title}: ${Object.entries(entry.facts).map(([locale, facts]) => `${locale} ${facts.length}`).join(", ")}`);
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
