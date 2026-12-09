import { spawn } from "node:child_process";
import { createReadStream } from "node:fs";
import { createInterface } from "node:readline";
import type { Readable } from "node:stream";

/** One row of the Lichess puzzle database (https://database.lichess.org/#puzzles). */
export type LichessCsvRow = {
  puzzleId: string;
  fen: string;
  moves: string;
  rating: number;
  ratingDeviation: number;
  popularity: number;
  nbPlays: number;
  themes: string;
  openingTags: string;
};

/** Column order of the Lichess file, used when the file has no header line. */
const LICHESS_COLUMNS = [
  "PuzzleId",
  "FEN",
  "Moves",
  "Rating",
  "RatingDeviation",
  "Popularity",
  "NbPlays",
  "Themes",
  "GameUrl",
  "OpeningTags",
] as const;

// Adapted from chessvolt.com app/(admin)/admin/puzzles/lib/lichess/parse-csv.ts
function parseCsvLine(line: string): string[] {
  const fields: string[] = [];
  let current = "";
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];

    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
      continue;
    }

    if (ch === "," && !inQuotes) {
      fields.push(current);
      current = "";
      continue;
    }

    current += ch;
  }

  fields.push(current);
  return fields;
}

function rowFromFields(fields: Record<string, string>): LichessCsvRow | null {
  const puzzleId = fields.PuzzleId?.trim();
  const fen = fields.FEN?.trim();
  const moves = fields.Moves?.trim();
  const rating = Number(fields.Rating);
  const ratingDeviation = Number(fields.RatingDeviation);
  const popularity = Number(fields.Popularity);
  const nbPlays = Number(fields.NbPlays);

  if (!puzzleId || !fen || !moves) return null;
  if (![rating, ratingDeviation, popularity, nbPlays].every(Number.isFinite)) return null;

  return {
    puzzleId,
    fen,
    moves,
    rating,
    ratingDeviation,
    popularity,
    nbPlays,
    themes: fields.Themes?.trim() ?? "",
    openingTags: fields.OpeningTags?.trim() ?? "",
  };
}

/** Opens the file as text; `.zst` files (the format Lichess publishes) are piped through `zstd -dc`. */
function openText(path: string): { input: Readable; close: () => void } {
  if (!path.endsWith(".zst")) {
    const input = createReadStream(path, { encoding: "utf8" });
    return { input, close: () => input.destroy() };
  }

  const child = spawn("zstd", ["-dc", path], { stdio: ["ignore", "pipe", "inherit"] });
  child.on("error", (error) => {
    throw new Error(`Could not run zstd to read ${path} (install it, or pass the decompressed .csv): ${error.message}`);
  });
  child.stdout.setEncoding("utf8");
  // Stopping early: end zstd before it reports a broken pipe.
  return { input: child.stdout, close: () => (child.kill(), child.stdout.destroy()) };
}

/**
 * Streams the rows of a Lichess puzzle CSV (.csv or .csv.zst). The full file has millions of rows, so it is never
 * loaded whole. Stop early by breaking out of the loop.
 */
export async function* readLichessCsv(path: string): AsyncGenerator<LichessCsvRow> {
  const { input, close } = openText(path);
  const lines = createInterface({ input, crlfDelay: Infinity });
  let header: string[] | null = null;
  let first = true;

  try {
    for await (const rawLine of lines) {
      const line = (first ? rawLine.replace(/^\uFEFF/, "") : rawLine).trim();
      if (!line) continue;

      const fields = parseCsvLine(line);

      if (first) {
        first = false;
        if (fields[0] === "PuzzleId") {
          header = fields;
          continue;
        }
      }

      const names: readonly string[] = header ?? LICHESS_COLUMNS;
      const byName: Record<string, string> = {};
      names.forEach((name, i) => {
        byName[name] = fields[i] ?? "";
      });

      const row = rowFromFields(byName);
      if (row) yield row;
    }
  } finally {
    lines.close();
    close();
  }
}
