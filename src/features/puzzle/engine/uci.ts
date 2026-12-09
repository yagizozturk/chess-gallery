import type { PieceSymbol, Square } from "chess.js";

/** A move in UCI notation: e2e4, e7e8q. */
export type Uci = string;

export type UciMove = { from: Square; to: Square; promotion?: PieceSymbol };

const UCI_PATTERN = /^([a-h][1-8])([a-h][1-8])([qrbn])?$/;

export function isUci(value: string): boolean {
  return UCI_PATTERN.test(value);
}

/** "e7e8q" → { from: "e7", to: "e8", promotion: "q" }. Throws on anything else. */
export function parseUci(uci: Uci): UciMove {
  const match = UCI_PATTERN.exec(uci.trim().toLowerCase());
  if (!match) throw new Error(`Not a UCI move: ${uci}`);
  const [, from, to, promotion] = match;
  return {
    from: from as Square,
    to: to as Square,
    ...(promotion ? { promotion: promotion as PieceSymbol } : {}),
  };
}

export function toUci(move: UciMove): Uci {
  return `${move.from}${move.to}${move.promotion ?? ""}`;
}

/** The space-separated move list stored in move_sequences.moves. */
export function parseMoveList(moves: string): Uci[] {
  return moves
    .trim()
    .split(/\s+/)
    .filter((move) => move.length > 0)
    .map((move) => move.toLowerCase());
}
