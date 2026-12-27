/**
 * Makes the bonus games (specs/034-bonus-games) out of the puzzles already in the database, and puts a
 * chest and a wheel on the map where a section has none.
 *
 *   npm run bonus:generate -- --target local|remote [--count 20]
 *
 *   check_bombs         a position from a puzzle's line where 3 to 7 squares give check
 *   find_blunder        the position after a puzzle's setup move, which on Lichess is the blunder
 *   finish_like_master  an endgame or mate puzzle
 *
 * It can run again: games made before keep their id and are worked out anew, new ones are added until
 * there are --count of each. Nothing is deleted. A section keeps the chest and the wheel it has.
 * Every section gets a chest; every second one (by its place on the map) a wheel too.
 */
import { createHash } from "node:crypto";
import { parseArgs } from "node:util";

import type { SupabaseClient } from "@supabase/supabase-js";
import { Chess } from "chess.js";

import { checkSquares } from "../src/features/bonus/check-squares.ts";
import { connect, parseTarget } from "./lib/supabase-target.ts";

const { values: args } = parseArgs({
  options: { target: { type: "string", default: "local" }, count: { type: "string", default: "20" } },
  strict: true,
});

const MIN_BOMBS = 3;
const MAX_BOMBS = 7;
const BOMBS_SECONDS = 45;
/** find_blunder: hard enough to think about, easy enough to see why. */
const BLUNDER_RATING = { min: 700, max: 1800 };
/** Puzzles read at most (the best liked first). */
const MAX_PUZZLES = 5000;
const PAGE = 1000;

type GameType = "check_bombs" | "find_blunder" | "finish_like_master";

const TEXTS: Record<GameType, { title_en: string; title_tr: string; description_en: string; description_tr: string }> = {
  check_bombs: {
    title_en: "Check bombs",
    title_tr: "Şah bombaları",
    description_en: "Put a bomb on every square where you can give check.",
    description_tr: "Şah çekebileceğin her kareye bir bomba koy.",
  },
  find_blunder: {
    title_en: "Find the blunder",
    title_tr: "Hatayı bul",
    description_en: "Your opponent's last move was a mistake. Which piece made it?",
    description_tr: "Rakibinin son hamlesi hataydı. Hangi taş hatalı oynadı?",
  },
  finish_like_master: {
    title_en: "Finish like a master",
    title_tr: "Usta gibi bitir",
    description_en: "The win is there. Find every move to the end.",
    description_tr: "Kazanç orada. Sona kadar bütün hamleleri bul.",
  },
};
const TYPES = Object.keys(TEXTS) as GameType[];

type Puzzle = {
  source_id: string | null;
  id: string;
  rating: number;
  move_sequence_id: string;
  move_sequences: { start_fen: string; setup_move: string | null; moves: string };
  puzzle_themes: { themes: { slug: string; category: string } | null }[];
};

type GameRow = {
  type: GameType;
  source_key: string;
  move_sequence_id: string | null;
  start_fen: string;
  answer_squares: string[];
  time_limit_seconds: number | null;
};

function uci(chess: Chess, move: string) {
  return chess.move({ from: move.slice(0, 2), to: move.slice(2, 4), promotion: move[4] });
}

/** The first position of the puzzle's line, the player to move, where 3 to 7 squares give check. */
function checkBombs(puzzle: Puzzle): Omit<GameRow, "type" | "source_key"> | null {
  const { start_fen, setup_move, moves } = puzzle.move_sequences;
  const chess = new Chess(start_fen);
  if (setup_move) uci(chess, setup_move);
  const line = moves.split(" ");
  for (let ply = 0; ply < line.length; ply++) {
    // In check most moves are out: a dull hunt.
    if (ply % 2 === 0 && !chess.isCheck()) {
      const squares = checkSquares(chess.fen());
      if (squares.length >= MIN_BOMBS && squares.length <= MAX_BOMBS) {
        return { move_sequence_id: null, start_fen: chess.fen(), answer_squares: squares, time_limit_seconds: BOMBS_SECONDS };
      }
    }
    uci(chess, line[ply]!);
  }
  return null;
}

function findBlunder(puzzle: Puzzle): Omit<GameRow, "type" | "source_key"> | null {
  const { start_fen, setup_move, moves } = puzzle.move_sequences;
  if (!setup_move || puzzle.rating < BLUNDER_RATING.min || puzzle.rating > BLUNDER_RATING.max) return null;
  const chess = new Chess(start_fen);
  const blunder = uci(chess, setup_move);
  // Castling moves two pieces: no one square is the answer.
  if (blunder.isKingsideCastle() || blunder.isQueensideCastle()) return null;
  // The FEN's en passant square and move counters would tell which piece moved.
  const [board, turn, castling] = chess.fen().split(" ");
  const fen = `${board} ${turn} ${castling} - 0 1`;
  const line = new Chess(fen);
  try {
    for (const move of moves.split(" ")) uci(line, move);
  } catch {
    return null; // The punishment is that very en passant.
  }
  return { move_sequence_id: puzzle.move_sequence_id, start_fen: fen, answer_squares: [blunder.to], time_limit_seconds: null };
}

function finishLikeMaster(puzzle: Puzzle): Omit<GameRow, "type" | "source_key"> | null {
  const { start_fen, moves } = puzzle.move_sequences;
  const fits = puzzle.puzzle_themes.some(({ themes }) => themes && (themes.category === "endgame" || themes.category === "mate_patterns"));
  // A finish is more than one move.
  if (!fits || moves.split(" ").length < 3) return null;
  return { move_sequence_id: puzzle.move_sequence_id, start_fen, answer_squares: [], time_limit_seconds: null };
}

const MAKERS: Record<GameType, (puzzle: Puzzle) => Omit<GameRow, "type" | "source_key"> | null> = {
  check_bombs: checkBombs,
  find_blunder: findBlunder,
  finish_like_master: finishLikeMaster,
};

const sourceKey = (type: GameType, puzzle: Puzzle) => `${type}:${puzzle.source_id ?? puzzle.id}`;
/** A shuffle that comes out the same every time. */
const order = (key: string) => createHash("sha256").update(key).digest("hex");

async function readPuzzles(client: SupabaseClient): Promise<Puzzle[]> {
  const puzzles: Puzzle[] = [];
  for (let from = 0; from < MAX_PUZZLES; from += PAGE) {
    const { data, error } = await client
      .from("puzzles")
      .select("id, source_id, rating, move_sequence_id, move_sequences(start_fen, setup_move, moves), puzzle_themes(themes(slug, category))")
      .eq("is_active", true)
      .eq("source", "lichess")
      .order("popularity", { ascending: false })
      .order("id")
      .range(from, from + PAGE - 1)
      .returns<Puzzle[]>();
    if (error) throw error;
    puzzles.push(...(data ?? []));
    if ((data ?? []).length < PAGE) break;
  }
  return puzzles;
}

async function syncGames(client: SupabaseClient, count: number): Promise<void> {
  const puzzles = await readPuzzles(client);
  const { data, error } = await client.from("bonus_games").select("source_key").returns<{ source_key: string }[]>();
  if (error) throw error;
  const existing = new Set((data ?? []).map((game) => game.source_key));
  // One puzzle, one game: a player should not meet the same position twice.
  const taken = new Set<string>();
  const rows: Record<GameType, GameRow[]> = { check_bombs: [], find_blunder: [], finish_like_master: [] };
  const inOrder = (type: GameType) =>
    puzzles
      .map((puzzle) => ({ puzzle, key: sourceKey(type, puzzle) }))
      .sort((a, b) => Number(existing.has(b.key)) - Number(existing.has(a.key)) || order(a.key).localeCompare(order(b.key)));

  for (const phase of ["existing", "new"] as const) {
    for (const type of TYPES) {
      for (const { puzzle, key } of inOrder(type)) {
        if (existing.has(key) !== (phase === "existing") || taken.has(puzzle.id)) continue;
        if (phase === "new" && rows[type].length >= count) break;
        const game = MAKERS[type](puzzle);
        if (!game) continue;
        taken.add(puzzle.id);
        rows[type].push({ type, source_key: key, ...game });
      }
    }
  }

  for (const type of TYPES) {
    const { error: upsertError } = await client
      .from("bonus_games")
      .upsert(rows[type].map((row) => ({ ...row, ...TEXTS[type] })), { onConflict: "source_key" });
    if (upsertError) throw upsertError;
    const short = rows[type].length < count ? ` (wanted ${count}: the database has no more fitting puzzles)` : "";
    console.error(`${type}: ${rows[type].length} games, ${rows[type].filter((row) => !existing.has(row.source_key)).length} new${short}`);
  }
}

/** Where a chest and a wheel stand in a section of this many steps: apart, and never at the painting. */
function placesIn(steps: number): { chest: number; wheel: number } {
  const chest = Math.max(1, Math.round(steps * 0.4));
  return { chest, wheel: Math.min(steps - 1, Math.max(chest + 2, Math.round(steps * 0.75))) };
}

type Placement = { section_id: string; after_step: number; kind: "chest" | "wheel"; game_id: string | null };

async function syncPlacements(client: SupabaseClient): Promise<void> {
  const sections = await client
    .from("sections")
    .select("id, order_index, grid_rows, grid_cols")
    .eq("is_active", true)
    .order("order_index")
    .returns<{ id: string; order_index: number; grid_rows: number; grid_cols: number }[]>();
  if (sections.error) throw sections.error;
  const placed = await client.from("bonus_placements").select("section_id, after_step, kind, game_id").returns<Placement[]>();
  if (placed.error) throw placed.error;
  const games = await client.from("bonus_games").select("id, type, source_key").eq("is_active", true).returns<{ id: string; type: string; source_key: string }[]>();
  if (games.error) throw games.error;

  const inChests = new Set((placed.data ?? []).map((placement) => placement.game_id));
  // The chests take the games in turn, famous games too once there are any.
  const types = [...TYPES, "famous_game"].filter((type) => (games.data ?? []).some((game) => game.type === type));
  const added: Placement[] = [];
  for (const [index, section] of (sections.data ?? []).entries()) {
    const own = (placed.data ?? []).filter((placement) => placement.section_id === section.id);
    const places = placesIn(section.grid_rows * section.grid_cols);
    const free = (step: number) => own.every((placement) => placement.after_step !== step);
    if (!own.some((placement) => placement.kind === "chest") && free(places.chest)) {
      const ofType = (games.data ?? []).filter((game) => game.type === types[index % types.length]).sort((a, b) => order(a.source_key).localeCompare(order(b.source_key)));
      const game = ofType.find((candidate) => !inChests.has(candidate.id)) ?? ofType[index % ofType.length];
      if (game) {
        inChests.add(game.id);
        added.push({ section_id: section.id, after_step: places.chest, kind: "chest", game_id: game.id });
      }
    }
    if (index % 2 === 1 && !own.some((placement) => placement.kind === "wheel") && free(places.wheel)) {
      added.push({ section_id: section.id, after_step: places.wheel, kind: "wheel", game_id: null });
    }
  }
  if (added.length > 0) {
    const { error } = await client.from("bonus_placements").insert(added);
    if (error) throw error;
  }
  console.error(`map: ${added.filter((p) => p.kind === "chest").length} chests and ${added.filter((p) => p.kind === "wheel").length} wheels added, ${(placed.data ?? []).length} already there`);
}

async function main(): Promise<void> {
  const count = Number(args.count);
  if (!Number.isInteger(count) || count < 1) throw new Error("--count must be a whole number, at least 1");
  const { client } = connect(parseTarget(args.target));
  await syncGames(client, count);
  await syncPlacements(client);
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
