/**
 * Makes the Check bombs and Find the blunder games (specs/036-bonus-games) out of the puzzles in the
 * database. The rules are in src/features/bonus/game-positions.ts.
 *
 *   npm run bonus:games -- --target local|remote [--count 30]
 *
 * It can run again: the games there are worked out anew under the same id, and new ones are added until
 * each type has --count of them. One whose puzzle is gone or no longer fits is turned off, not deleted.
 */
import { createHash } from "node:crypto";
import { parseArgs } from "node:util";

import type { SupabaseClient } from "@supabase/supabase-js";

import { blunderPosition, bombsPosition, type PuzzleLine } from "../src/features/bonus/game-positions.ts";
import { connect, parseTarget } from "./lib/supabase-target.ts";

const { values: args } = parseArgs({
  options: { target: { type: "string", default: "local" }, count: { type: "string", default: "30" } },
  strict: true,
});

/** The wheel needs enough of each that a lost game is followed by another one. */
const MIN_COUNT = 20;
/** find_blunder: hard enough to think about, easy enough to see why. */
const BLUNDER_RATING = { min: 700, max: 1800 };
/** Puzzles read at most, the best liked first. */
const MAX_PUZZLES = 5000;
const PAGE = 1000;

const TYPES = ["check_bombs", "find_blunder"] as const;
type GameType = (typeof TYPES)[number];
type Puzzle = { source_id: string; rating: number; move_sequences: { start_fen: string; setup_move: string | null; moves: string } };
type Game = { type: GameType; source_key: string; start_fen: string; answer_squares: string[]; moves: string[]; is_active: true };

function makeGame(type: GameType, puzzle: Puzzle): Pick<Game, "start_fen" | "answer_squares" | "moves"> | null {
  const { start_fen, setup_move, moves } = puzzle.move_sequences;
  const line: PuzzleLine = { startFen: start_fen, setupMove: setup_move, moves: moves.split(" ") };
  if (type === "check_bombs") {
    const position = bombsPosition(line);
    return position && { start_fen: position.fen, answer_squares: position.squares, moves: [] };
  }
  if (puzzle.rating < BLUNDER_RATING.min || puzzle.rating > BLUNDER_RATING.max) return null;
  const position = blunderPosition(line);
  return position && { start_fen: position.fen, answer_squares: [position.square], moves: position.punishment };
}

async function readPuzzles(client: SupabaseClient): Promise<Puzzle[]> {
  const puzzles: Puzzle[] = [];
  for (let from = 0; from < MAX_PUZZLES; from += PAGE) {
    const { data, error } = await client
      .from("puzzles")
      .select("source_id, rating, move_sequences(start_fen, setup_move, moves)")
      .eq("is_active", true)
      .eq("source", "lichess")
      .order("popularity", { ascending: false })
      .order("id")
      .range(from, from + PAGE - 1)
      .returns<Puzzle[]>();
    if (error) throw error;
    puzzles.push(...data);
    if (data.length < PAGE) break;
  }
  return puzzles;
}

const sourceKey = (type: GameType, puzzle: Puzzle) => `${type}:${puzzle.source_id}`;
/** A shuffle that comes out the same every time. */
const shuffleKey = (key: string) => createHash("sha256").update(key).digest("hex");

async function main(): Promise<void> {
  const count = Number(args.count);
  if (!Number.isInteger(count) || count < MIN_COUNT) throw new Error(`--count must be a whole number, at least ${MIN_COUNT}`);
  const { client } = connect(parseTarget(args.target));

  const puzzles = await readPuzzles(client);
  const { data, error } = await client.from("bonus_games").select("source_key").in("type", TYPES).returns<{ source_key: string }[]>();
  if (error) throw error;
  const existing = new Set(data.map((game) => game.source_key));

  const games: Record<GameType, Game[]> = { check_bombs: [], find_blunder: [] };
  // One puzzle, one game: a player should not meet the same position twice. The games there come first.
  const used = new Set<Puzzle>();
  const collect = (type: GameType, wanted: (key: string) => boolean, limit: number) => {
    const candidates = puzzles
      .map((puzzle) => ({ puzzle, key: sourceKey(type, puzzle) }))
      .filter(({ key }) => wanted(key))
      .sort((a, b) => shuffleKey(a.key).localeCompare(shuffleKey(b.key)));
    for (const { puzzle, key } of candidates) {
      if (games[type].length >= limit) return;
      const game = used.has(puzzle) ? null : makeGame(type, puzzle);
      if (!game) continue;
      used.add(puzzle);
      games[type].push({ type, source_key: key, ...game, is_active: true });
    }
  };
  for (const type of TYPES) collect(type, (key) => existing.has(key), Infinity);
  for (const type of TYPES) collect(type, (key) => !existing.has(key), count);

  for (const type of TYPES) {
    if (games[type].length < MIN_COUNT) throw new Error(`${type}: only ${games[type].length} puzzles fit, at least ${MIN_COUNT} are needed`);
  }
  const all = TYPES.flatMap((type) => games[type]);
  const saved = await client.from("bonus_games").upsert(all, { onConflict: "source_key" });
  if (saved.error) throw saved.error;
  const kept = new Set(all.map((game) => game.source_key));
  const off = [...existing].filter((key) => !kept.has(key));
  if (off.length > 0) {
    const turnedOff = await client.from("bonus_games").update({ is_active: false }).in("source_key", off);
    if (turnedOff.error) throw turnedOff.error;
  }

  for (const type of TYPES) {
    const added = games[type].filter((game) => !existing.has(game.source_key)).length;
    console.error(`${type}: ${games[type].length} games, ${added} new${games[type].length < count ? ` (wanted ${count}: no more puzzles fit)` : ""}`);
  }
  if (off.length > 0) console.error(`${off.length} turned off`);
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
