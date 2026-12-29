/**
 * Puts the openings of assets/bonus/openings.json in the database (specs/036-bonus-games).
 *
 *   npm run bonus:openings -- --target local|remote
 *
 * The file is edited by hand; its fields and the rules it is checked by are in
 * src/features/bonus/opening.ts. Nothing is written if one opening is wrong, or if one is not approved
 * and the target is remote. An opening taken off the list is turned off.
 */
import { readFileSync } from "node:fs";
import { parseArgs } from "node:util";

import { DEFAULT_POSITION } from "chess.js";

import { type OpeningEntry, readOpening, unapprovedFor } from "../src/features/bonus/opening.ts";
import { checkEntries, isText, saveBonusGames } from "./lib/bonus-content.ts";
import { connect, parseTarget } from "./lib/supabase-target.ts";

const CONFIG = "assets/bonus/openings.json";

const { values: args } = parseArgs({ options: { target: { type: "string", default: "local" } }, strict: true });

function check(entry: OpeningEntry): void {
  if (!isText(entry.name)) throw new Error("name is needed");
  if (entry.side !== "white" && entry.side !== "black") throw new Error("side must be white or black");
  if (typeof entry.approved !== "boolean") throw new Error("approved must be true or false");
  readOpening(entry);
}

async function main(): Promise<void> {
  const target = parseTarget(args.target);
  const entries = JSON.parse(readFileSync(CONFIG, "utf8")) as OpeningEntry[];
  checkEntries(CONFIG, entries, check);
  const unapproved = unapprovedFor(target, entries);
  if (unapproved.length > 0) throw new Error(`Not approved yet, nothing was loaded: ${unapproved.join(", ")}. Read the comments, then set "approved": true in ${CONFIG}`);

  const { client } = connect(target);
  const rows = entries.map((entry) => {
    const { moves, firstPly, comments } = readOpening(entry);
    return {
      type: "opening" as const,
      source_key: `opening:${entry.key}`,
      start_fen: DEFAULT_POSITION,
      moves,
      first_ply: firstPly,
      details: { name: entry.name, comments },
    };
  });
  const off = await saveBonusGames(client, ["opening"], rows);
  for (const [i, { source_key, moves }] of rows.entries()) console.error(`${source_key}: ${moves.length} moves${entries[i]!.approved ? "" : " (not approved yet)"}`);
  for (const key of off) console.error(`${key}: not in ${CONFIG}, turned off`);
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
