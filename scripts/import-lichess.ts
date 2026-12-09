/**
 * Imports puzzles from the Lichess puzzle database (the only source) into the seed or a database.
 *
 *   npm run import:lichess -- --csv <lichess_db_puzzle.csv[.zst]> [options]
 *
 * Where to:
 *   (no --target)              Rewrite the puzzle part of supabase/seed.sql (see --out).
 *   --target local             Upsert into the local Supabase stack (URL and service key from `supabase status`).
 *   --target remote            Upsert into the cloud project: SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY from .env.
 *   Database targets skip rows that already exist, so the import can be re-run or extended.
 *
 * Which puzzles:
 *   --ids-file <path>          Lichess PuzzleIds to take, one per line (or comma/space separated).
 *   (no --ids-file)            Sample popular puzzles across the rating range.
 *
 * Options:
 *   --limit <n>                Puzzles to import (default 300, e.g. 50000 for a database target), spread evenly
 *                              over rating buckets.
 *   --min-rating <n>           Lowest bucket (default 600).  --max-rating <n>  Highest (default 2600).
 *   --bucket-size <n>          Rating bucket width (default 100).
 *   --min-popularity <n>       Sampling only (default 85).   --min-plays <n>   Sampling only (default 500).
 *   --out <path>               File to update (default supabase/seed.sql).
 *
 * Mapping: FEN → start_fen (position before the opponent's move), the first move of Moves → setup_move,
 * the rest → moves. Every move is replayed with chess.js; a puzzle with an illegal move is skipped.
 *
 * The output replaces the lines between the BEGIN/END GENERATED markers in the out file, so the hand-written
 * part of the seed (paintings, sections, chapters) stays. Ids are UUIDv5 of the Lichess id, so re-running the
 * script gives the same rows.
 */
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { parseArgs } from "node:util";

import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { Chess } from "chess.js";

import { readLichessCsv, type LichessCsvRow } from "./lichess/csv.ts";
import { resolveThemes, type ResolvedTheme } from "./lichess/themes.ts";

const BEGIN_MARKER = "-- BEGIN GENERATED PUZZLES";
const END_MARKER = "-- END GENERATED PUZZLES";
const SOURCE = "lichess";
// Fixed namespace for UUIDv5 ids of imported rows.
const UUID_NAMESPACE = "6f1c0b2e-8c1d-4f57-9a43-2d6b0f5e9a10";

type PreparedPuzzle = {
  sourceId: string;
  startFen: string;
  setupMove: string;
  moves: string;
  rating: number;
  ratingDeviation: number;
  popularity: number;
  themes: ResolvedTheme[];
};

// --------------------------------------------------------------------------------------------------------------------
// Arguments
// --------------------------------------------------------------------------------------------------------------------
const { values: args } = parseArgs({
  options: {
    csv: { type: "string" },
    "ids-file": { type: "string" },
    target: { type: "string" },
    limit: { type: "string", default: "300" },
    "min-rating": { type: "string", default: "600" },
    "max-rating": { type: "string", default: "2600" },
    "bucket-size": { type: "string", default: "100" },
    "min-popularity": { type: "string", default: "85" },
    "min-plays": { type: "string", default: "500" },
    out: { type: "string", default: "supabase/seed.sql" },
  },
  strict: true,
});

function intArg(name: keyof typeof args): number {
  const value = Number(args[name]);
  if (!Number.isInteger(value)) throw new Error(`--${name} must be an integer`);
  return value;
}

// --------------------------------------------------------------------------------------------------------------------
// Ids
// --------------------------------------------------------------------------------------------------------------------
function readIdsFile(path: string): Set<string> {
  return new Set(
    readFileSync(path, "utf8")
      .split(/[\s,]+/)
      .map((id) => id.trim())
      .filter(Boolean),
  );
}

// --------------------------------------------------------------------------------------------------------------------
// Rows
// --------------------------------------------------------------------------------------------------------------------
function playUci(game: Chess, uci: string): boolean {
  try {
    return game.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] }) != null;
  } catch {
    return false;
  }
}

/** Lichess row → move sequence, or the reason it cannot be used. */
function prepare(row: LichessCsvRow): PreparedPuzzle | string {
  const uciMoves = row.moves.split(/\s+/).filter(Boolean);
  if (uciMoves.length < 2) return "needs a setup move and at least one solution move";
  if (!uciMoves.every((m) => /^[a-h][1-8][a-h][1-8][qrbn]?$/.test(m))) return "moves are not UCI";
  if (row.rating < 100 || row.rating > 3500) return `rating ${row.rating} out of range`;

  let game: Chess;
  try {
    game = new Chess(row.fen);
  } catch {
    return "invalid FEN";
  }

  for (const uci of uciMoves) {
    if (!playUci(game, uci)) return `illegal move ${uci}`;
  }

  const [setupMove, ...moves] = uciMoves;

  return {
    sourceId: row.puzzleId,
    startFen: row.fen,
    setupMove: setupMove!,
    moves: moves.join(" "),
    rating: row.rating,
    ratingDeviation: Math.min(500, Math.max(0, row.ratingDeviation)),
    popularity: Math.min(100, Math.max(-100, row.popularity)),
    themes: resolveThemes(row.themes, row.openingTags).themes,
  };
}

/** Rating buckets [min, min+size), ..., the last one open-ended above max; rows outside [min, ∞) are dropped. */
function bucketOf(rating: number, minRating: number, maxRating: number, size: number): number | null {
  if (rating < minRating) return null;
  return Math.floor((Math.min(rating, maxRating) - minRating) / size);
}

/** Round-robin over buckets so the result is spread over the rating range. */
function spread(buckets: PreparedPuzzle[][], limit: number): PreparedPuzzle[] {
  const result: PreparedPuzzle[] = [];
  for (let round = 0; result.length < limit; round++) {
    let added = false;
    for (const bucket of buckets) {
      const puzzle = bucket[round];
      if (puzzle && result.length < limit) {
        result.push(puzzle);
        added = true;
      }
    }
    if (!added) break;
  }
  return result.sort((a, b) => a.rating - b.rating || a.sourceId.localeCompare(b.sourceId));
}

// --------------------------------------------------------------------------------------------------------------------
// SQL
// --------------------------------------------------------------------------------------------------------------------
function uuidV5(name: string, namespace = UUID_NAMESPACE): string {
  const ns = Buffer.from(namespace.replace(/-/g, ""), "hex");
  const hash = createHash("sha1").update(ns).update(name, "utf8").digest();
  hash[6] = (hash[6]! & 0x0f) | 0x50;
  hash[8] = (hash[8]! & 0x3f) | 0x80;
  const hex = hash.subarray(0, 16).toString("hex");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

function sql(value: string | number | null): string {
  if (value === null) return "null";
  if (typeof value === "number") return String(value);
  return `'${value.replace(/'/g, "''")}'`;
}

function buildSql(puzzles: PreparedPuzzle[], describe: string): string {
  const themes = new Map<string, ResolvedTheme>();
  for (const puzzle of puzzles) for (const theme of puzzle.themes) if (!themes.has(theme.slug)) themes.set(theme.slug, theme);

  const lines: string[] = [
    BEGIN_MARKER,
    `-- Written by scripts/import-lichess.ts (${describe}). Do not edit by hand; re-run the script.`,
    `-- ${puzzles.length} puzzles from the Lichess puzzle database (CC0), ratings ${puzzles[0]?.rating ?? "-"}–${puzzles.at(-1)?.rating ?? "-"}.`,
    "",
  ];

  if (themes.size > 0) {
    lines.push("insert into public.themes (slug, title, category) values");
    lines.push(
      [...themes.values()]
        .sort((a, b) => a.slug.localeCompare(b.slug))
        .map((t) => `  (${sql(t.slug)}, ${sql(t.title)}, ${sql(t.category)})`)
        .join(",\n") + "\non conflict (slug) do nothing;",
      "",
    );
  }

  lines.push("insert into public.move_sequences (id, start_fen, setup_move, moves) values");
  lines.push(
    puzzles
      .map((p) => `  (${sql(uuidV5(`move_sequence:${SOURCE}:${p.sourceId}`))}, ${sql(p.startFen)}, ${sql(p.setupMove)}, ${sql(p.moves)})`)
      .join(",\n") + ";",
    "",
  );

  lines.push("insert into public.puzzles (id, move_sequence_id, type, rating, rating_deviation, popularity, source, source_id) values");
  lines.push(
    puzzles
      .map(
        (p) =>
          `  (${sql(uuidV5(`puzzle:${SOURCE}:${p.sourceId}`))}, ${sql(uuidV5(`move_sequence:${SOURCE}:${p.sourceId}`))}, 'tactic', ` +
          `${p.rating}, ${p.ratingDeviation}, ${p.popularity}, ${sql(SOURCE)}, ${sql(p.sourceId)})`,
      )
      .join(",\n") + ";",
    "",
  );

  const links = puzzles.flatMap((p) => p.themes.map((t) => ({ puzzleId: uuidV5(`puzzle:${SOURCE}:${p.sourceId}`), slug: t.slug, weight: t.weight })));
  if (links.length > 0) {
    lines.push("insert into public.puzzle_themes (puzzle_id, theme_id, weight)");
    lines.push("select v.puzzle_id::uuid, t.id, v.weight from (values");
    lines.push(links.map((l) => `  (${sql(l.puzzleId)}, ${sql(l.slug)}, ${l.weight})`).join(",\n"));
    lines.push(") as v (puzzle_id, slug, weight)", "join public.themes t on t.slug = v.slug;", "");
  }

  lines.push(END_MARKER);
  return lines.join("\n");
}

function writeIntoSeed(path: string, block: string): void {
  const current = readFileSync(path, "utf8");
  const begin = current.indexOf(BEGIN_MARKER);
  const end = current.indexOf(END_MARKER);
  if (begin === -1 || end === -1 || end < begin) {
    throw new Error(`${path} must contain the lines "${BEGIN_MARKER}" and "${END_MARKER}"`);
  }
  writeFileSync(path, current.slice(0, begin) + block + current.slice(end + END_MARKER.length));
}

// --------------------------------------------------------------------------------------------------------------------
// Database targets
// --------------------------------------------------------------------------------------------------------------------
function connect(target: "local" | "remote"): SupabaseClient {
  let url: string | undefined;
  let key: string | undefined;

  if (target === "local") {
    const status = spawnSync("npx", ["supabase", "status", "-o", "json"], { encoding: "utf8" });
    const json = status.stdout.slice(status.stdout.indexOf("{"), status.stdout.lastIndexOf("}") + 1);
    if (status.status !== 0 || !json) throw new Error("Could not read `supabase status`; is the local stack running (npm run db:start)?");
    const info = JSON.parse(json) as Record<string, string>;
    url = info.API_URL;
    key = info.SERVICE_ROLE_KEY ?? info.SECRET_KEY;
  } else {
    if (existsSync(".env")) process.loadEnvFile(".env");
    url = process.env.SUPABASE_URL;
    key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  }

  if (!url || !key) {
    throw new Error(
      target === "local" ? "supabase status did not give API_URL and SERVICE_ROLE_KEY" : "Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in .env (see .env.example)",
    );
  }
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

function chunks<T>(items: T[], size: number): T[][] {
  const result: T[][] = [];
  for (let i = 0; i < items.length; i += size) result.push(items.slice(i, i + size));
  return result;
}

/** Inserts rows that are not there yet; existing rows (same id / slug / link) are left alone. */
async function insertMissing(client: SupabaseClient, table: string, rows: Record<string, unknown>[], onConflict: string): Promise<void> {
  for (const batch of chunks(rows, 1000)) {
    const { error } = await client.from(table).upsert(batch, { onConflict, ignoreDuplicates: true });
    if (error) throw new Error(`Writing ${table}: ${error.message}`);
  }
}

async function writeToDatabase(client: SupabaseClient, puzzles: PreparedPuzzle[]): Promise<void> {
  const themes = new Map<string, ResolvedTheme>();
  for (const puzzle of puzzles) for (const theme of puzzle.themes) if (!themes.has(theme.slug)) themes.set(theme.slug, theme);

  await insertMissing(
    client,
    "themes",
    [...themes.values()].map((t) => ({ slug: t.slug, title: t.title, category: t.category })),
    "slug",
  );

  const themeIds = new Map<string, string>();
  for (const slugs of chunks([...themes.keys()], 200)) {
    const { data, error } = await client.from("themes").select("id, slug").in("slug", slugs);
    if (error) throw new Error(`Reading themes: ${error.message}`);
    for (const row of data ?? []) themeIds.set(row.slug as string, row.id as string);
  }

  await insertMissing(
    client,
    "move_sequences",
    puzzles.map((p) => ({
      id: uuidV5(`move_sequence:${SOURCE}:${p.sourceId}`),
      start_fen: p.startFen,
      setup_move: p.setupMove,
      moves: p.moves,
    })),
    "id",
  );

  await insertMissing(
    client,
    "puzzles",
    puzzles.map((p) => ({
      id: uuidV5(`puzzle:${SOURCE}:${p.sourceId}`),
      move_sequence_id: uuidV5(`move_sequence:${SOURCE}:${p.sourceId}`),
      type: "tactic",
      rating: p.rating,
      rating_deviation: p.ratingDeviation,
      popularity: p.popularity,
      source: SOURCE,
      source_id: p.sourceId,
    })),
    "id",
  );

  await insertMissing(
    client,
    "puzzle_themes",
    puzzles.flatMap((p) =>
      p.themes.map((t) => ({ puzzle_id: uuidV5(`puzzle:${SOURCE}:${p.sourceId}`), theme_id: themeIds.get(t.slug), weight: t.weight })),
    ),
    "puzzle_id,theme_id",
  );
}

// --------------------------------------------------------------------------------------------------------------------
// Main
// --------------------------------------------------------------------------------------------------------------------
async function main(): Promise<void> {
  const csvPath = args.csv;
  if (!csvPath) throw new Error("--csv <path to lichess_db_puzzle.csv or .csv.zst> is required");
  const target = args.target;
  if (target !== undefined && target !== "local" && target !== "remote") throw new Error("--target must be local or remote");
  // Fail on missing credentials before scanning millions of rows.
  const client = target ? connect(target) : null;

  const limit = intArg("limit");
  const minRating = intArg("min-rating");
  const maxRating = intArg("max-rating");
  const bucketSize = intArg("bucket-size");
  const bucketCount = Math.floor((maxRating - minRating) / bucketSize) + 1;
  const perBucket = Math.ceil(limit / bucketCount);

  let ids: Set<string> | null = null;
  let describe: string;
  if (args["ids-file"]) {
    ids = readIdsFile(args["ids-file"]);
    describe = `ids from ${args["ids-file"]}`;
  } else {
    describe = `sample: popularity >= ${args["min-popularity"]}, plays >= ${args["min-plays"]}`;
  }
  if (ids) console.error(`${ids.size} ids to match`);

  const minPopularity = intArg("min-popularity");
  const minPlays = intArg("min-plays");
  const buckets: PreparedPuzzle[][] = Array.from({ length: bucketCount }, () => []);
  const skipped = new Map<string, number>();
  let matched = 0;
  let scanned = 0;

  for await (const row of readLichessCsv(csvPath)) {
    scanned++;
    if (ids) {
      if (!ids.has(row.puzzleId)) continue;
      matched++;
    } else if (row.popularity < minPopularity || row.nbPlays < minPlays) {
      continue;
    }

    const bucket = bucketOf(row.rating, minRating, maxRating, bucketSize);
    if (bucket === null) continue;
    // Sampling keeps only what it needs per bucket; with ids every match is kept, then spread.
    if (!ids && buckets[bucket]!.length >= perBucket) continue;

    const prepared = prepare(row);
    if (typeof prepared === "string") {
      skipped.set(prepared, (skipped.get(prepared) ?? 0) + 1);
      continue;
    }
    buckets[bucket]!.push(prepared);

    if (ids ? matched === ids.size : buckets.every((b) => b.length >= perBucket)) break;
  }

  const puzzles = spread(buckets, limit);
  if (puzzles.length === 0) throw new Error("No puzzles selected");

  if (client) {
    await writeToDatabase(client, puzzles);
  } else {
    writeIntoSeed(args.out!, buildSql(puzzles, describe));
  }

  console.error(`Scanned ${scanned} rows${ids ? `, matched ${matched} of ${ids.size} ids` : ""}.`);
  for (const [reason, count] of skipped) console.error(`Skipped ${count}: ${reason}`);
  console.error(
    `Selected ${puzzles.length} puzzles${client ? ` for the ${target} database` : ` into ${args.out}`}. Per bucket: ` +
      buckets.map((b, i) => `${minRating + i * bucketSize}:${puzzles.filter((p) => bucketOf(p.rating, minRating, maxRating, bucketSize) === i).length}`).join(" "),
  );
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
