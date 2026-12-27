/**
 * Puts the famous games of assets/bonus/famous-games.json in the database (specs/034-bonus-games).
 *
 *   npm run bonus:famous -- --target local|remote
 *
 * The file is edited by hand; its fields are in src/features/bonus/famous-game.ts. chess.js plays every
 * move, and nothing is written if one is wrong. A game taken off the list stays in the database, turned
 * off: the wheel no longer draws it, a chest that holds it keeps it.
 */
import { readFileSync } from "node:fs";
import { parseArgs } from "node:util";

import { type FamousGameEntry, famousGamePuzzle } from "../src/features/bonus/famous-game.ts";
import { connect, parseTarget } from "./lib/supabase-target.ts";
import { uuidV5 } from "./lib/uuid.ts";

const CONFIG = "assets/bonus/famous-games.json";
/** A namespace of our own for the move sequences' ids: the same key always gives the same row. */
const NAMESPACE = "7b0a4c1e-3f52-4d0b-9a6e-0f34b0c5a034";

const { values: args } = parseArgs({ options: { target: { type: "string", default: "local" } }, strict: true });

function problemOf(entry: FamousGameEntry): string | null {
  const text = (value: unknown) => typeof value === "string" && value.trim() !== "";
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(entry.key ?? "")) return "key must be a-z, 0-9 and -";
  if (!text(entry.white) || !text(entry.black)) return "white and black are needed";
  if (entry.year !== null && !Number.isInteger(entry.year)) return "year must be a whole number or null";
  if (entry.event !== null && !text(entry.event)) return "event must be a text or null";
  for (const field of ["title", "description"] as const) {
    if (!text(entry[field]?.en) || !text(entry[field]?.tr)) return `${field} is needed in en and tr`;
  }
  try {
    famousGamePuzzle(entry);
    return null;
  } catch (error) {
    return error instanceof Error ? error.message : String(error);
  }
}

async function main(): Promise<void> {
  const entries = JSON.parse(readFileSync(CONFIG, "utf8")) as FamousGameEntry[];
  if (!Array.isArray(entries)) throw new Error(`${CONFIG} must be a list of games`);
  const problems = entries.flatMap((entry) => {
    const problem = problemOf(entry);
    return problem ? [`${entry.key ?? "?"}: ${problem}`] : [];
  });
  if (new Set(entries.map((entry) => entry.key)).size < entries.length) problems.push("two games have the same key");
  if (problems.length > 0) throw new Error(`${CONFIG}:\n  ${problems.join("\n  ")}`);

  const { client } = connect(parseTarget(args.target));
  const keys = entries.map((entry) => `famous_game:${entry.key}`);
  for (const entry of entries) {
    const puzzle = famousGamePuzzle(entry);
    const id = uuidV5(entry.key, NAMESPACE);
    const sequence = await client
      .from("move_sequences")
      .upsert({ id, start_fen: puzzle.startFen, setup_move: puzzle.setupMove, moves: puzzle.moves, pgn: entry.moves });
    if (sequence.error) throw sequence.error;
    const game = await client.from("bonus_games").upsert(
      {
        type: "famous_game",
        source_key: `famous_game:${entry.key}`,
        move_sequence_id: id,
        start_fen: puzzle.startFen,
        title_en: entry.title.en.trim(),
        title_tr: entry.title.tr.trim(),
        description_en: entry.description.en.trim(),
        description_tr: entry.description.tr.trim(),
        white_player: entry.white.trim(),
        black_player: entry.black.trim(),
        year: entry.year,
        event: entry.event?.trim() ?? null,
        is_active: true,
      },
      { onConflict: "source_key" },
    );
    if (game.error) throw game.error;
    console.error(`${entry.key}: ${puzzle.moves}`);
  }

  const { data, error } = await client.from("bonus_games").select("source_key").eq("type", "famous_game").eq("is_active", true).returns<{ source_key: string }[]>();
  if (error) throw error;
  for (const { source_key } of (data ?? []).filter((game) => !keys.includes(game.source_key))) {
    const off = await client.from("bonus_games").update({ is_active: false }).eq("source_key", source_key);
    if (off.error) throw off.error;
    console.error(`${source_key}: not in ${CONFIG}, turned off`);
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
