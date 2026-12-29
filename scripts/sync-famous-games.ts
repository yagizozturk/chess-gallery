/**
 * Puts the famous games of assets/bonus/famous-games.json in the database (specs/036-bonus-games).
 *
 *   npm run bonus:famous -- --target local|remote
 *
 * The file is edited by hand; its fields and the rules it is checked by are in
 * src/features/bonus/famous-game.ts. Nothing is written if one game is wrong. A game taken off the list
 * is turned off: the wheels no longer stop on it.
 */
import { readFileSync } from "node:fs";
import { parseArgs } from "node:util";

import { DEFAULT_POSITION } from "chess.js";

import { famousGame, type FamousGameEntry } from "../src/features/bonus/famous-game.ts";
import { checkEntries, isText, saveBonusGames } from "./lib/bonus-content.ts";
import { connect, parseTarget } from "./lib/supabase-target.ts";

const CONFIG = "assets/bonus/famous-games.json";

const { values: args } = parseArgs({ options: { target: { type: "string", default: "local" } }, strict: true });

function check(entry: FamousGameEntry): void {
  for (const field of ["title", "description", "white", "black", "whiteShort", "blackShort", "moves", "from"] as const) {
    if (!isText(entry[field])) throw new Error(`${field} is needed`);
  }
  if (entry.year !== null && !Number.isInteger(entry.year)) throw new Error("year must be a whole number, or null");
  if (entry.event !== null && !isText(entry.event)) throw new Error("event must be a text, or null");
  if (new Set(entry.sources).size < 2) throw new Error("sources: the moves must be checked in two places");
  famousGame(entry);
}

async function main(): Promise<void> {
  const entries = JSON.parse(readFileSync(CONFIG, "utf8")) as FamousGameEntry[];
  checkEntries(CONFIG, entries, check);

  const { client } = connect(parseTarget(args.target));
  const rows = entries.map((entry) => {
    const { moves, firstPly, otherMates } = famousGame(entry);
    return {
      type: "famous_game" as const,
      source_key: `famous_game:${entry.key}`,
      start_fen: DEFAULT_POSITION,
      moves,
      first_ply: firstPly,
      other_mates: otherMates,
      details: {
        title: entry.title,
        description: entry.description,
        white: entry.white,
        black: entry.black,
        white_short: entry.whiteShort,
        black_short: entry.blackShort,
        year: entry.year,
        event: entry.event,
      },
    };
  });
  const off = await saveBonusGames(client, ["famous_game"], rows);
  for (const { source_key, moves, first_ply } of rows) console.error(`${source_key}: ${first_ply} moves watched, then ${moves.slice(first_ply).join(" ")}`);
  for (const key of off) console.error(`${key}: not in ${CONFIG}, turned off`);
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
