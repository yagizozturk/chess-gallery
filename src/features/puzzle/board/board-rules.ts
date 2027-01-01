import { Chess, type Color, type PieceSymbol, type Square } from "chess.js";

import { parseUci, toUci, type Uci, type UciMove } from "@/features/puzzle/engine/uci";

// =================================================================================================
// What the board needs to know about chess, as pure functions over a FEN (chess.js does the rules).
// Runs on the JS thread only, never in a worklet.
// =================================================================================================

/** Pieces a pawn can become, in the order the picker shows them. */
export const PROMOTION_PIECES = ["q", "r", "b", "n"] as const satisfies readonly PieceSymbol[];
export type PromotionPiece = (typeof PROMOTION_PIECES)[number];

export type LegalTarget = { square: Square; capture: boolean };

export type MoveDecision =
  | { kind: "illegal" }
  /** Legal, but the player has to choose the piece first. */
  | { kind: "promotion"; color: Color }
  | { kind: "move"; uci: Uci };

/** A piece of a position. */
export type PlacedPiece = { square: Square; type: PieceSymbol; color: Color };

/** A piece on the board. The id stays with it from move to move, so its view can slide. */
export type BoardPiece = PlacedPiece & { id: number };

/** The rules the board plays by: chess.js's (CHESS_RULES), or a caller's own (the lessons, src/features/basics). */
export type BoardRules = {
  /** Every piece of a position. */
  pieces: (fen: string) => PlacedPiece[];
  /** The side to move has a piece on this square. */
  isOwnPiece: (fen: string, square: Square) => boolean;
  /** Squares the piece can move to. */
  legalTargets: (fen: string, from: Square) => LegalTarget[];
  /** What dropping the piece of `from` on `to` means. */
  decideMove: (fen: string, from: Square, to: Square) => MoveDecision;
  /** Plays a move; null when it cannot be played. */
  applyMove: (fen: string, uci: Uci) => { fen: string; move: UciMove } | null;
  /** The king that is checkmated in this position, if any. */
  matedKing: (fen: string) => Square | null;
};

/** Every piece of a position. */
function piecesOf(fen: string): PlacedPiece[] {
  return new Chess(fen)
    .board()
    .flat()
    .filter((piece) => piece !== null);
}

/** The side to move has a piece on this square. */
export function isOwnPiece(fen: string, square: Square): boolean {
  const chess = new Chess(fen);
  return chess.get(square)?.color === chess.turn();
}

/** Squares the piece can move to (the four promotions of a move count once). */
export function legalTargets(fen: string, from: Square): LegalTarget[] {
  const targets = new Map<Square, LegalTarget>();
  for (const move of new Chess(fen).moves({ square: from, verbose: true })) {
    targets.set(move.to, { square: move.to, capture: move.isCapture() || move.isEnPassant() });
  }
  return [...targets.values()];
}

/** What dropping the piece of `from` on `to` means. */
export function decideMove(fen: string, from: Square, to: Square): MoveDecision {
  const move = new Chess(fen).moves({ square: from, verbose: true }).find((candidate) => candidate.to === to);
  if (!move) return { kind: "illegal" };
  return move.promotion ? { kind: "promotion", color: move.color } : { kind: "move", uci: toUci({ from, to }) };
}

/** Plays a move; null when it is not legal. */
export function applyMove(fen: string, uci: Uci): { fen: string; move: UciMove } | null {
  const chess = new Chess(fen);
  try {
    const move = parseUci(uci);
    chess.move(move);
    return { fen: chess.fen(), move };
  } catch {
    return null;
  }
}

/** The king that is checkmated in this position, if any. */
export function matedKing(fen: string): Square | null {
  const chess = new Chess(fen);
  return chess.isCheckmate() ? (chess.findPiece({ type: "k", color: chess.turn() })[0] ?? null) : null;
}

/**
 * The pieces of a position, keeping the ids of `previous` so that only what moved gets a new square:
 *   1. the piece of `moved.from` is the one on `moved.to`, even when its type changes (promotion, or
 *      taking a promotion back);
 *   2. a piece that is still on its square keeps its id;
 *   3. what is left is matched by type and colour (the rook when castling);
 *   4. anything else is new (a captured piece coming back).
 */
export function trackPieces(fen: string, previous: readonly BoardPiece[], moved?: { from: Square; to: Square }): BoardPiece[] {
  return trackPlaced(piecesOf(fen), previous, moved);
}

/** trackPieces over a position already read. */
export function trackPlaced(placed: readonly PlacedPiece[], previous: readonly BoardPiece[], moved?: { from: Square; to: Square }): BoardPiece[] {
  const remaining = new Map(previous.map((piece) => [piece.square, piece]));
  let nextId = previous.reduce((max, piece) => Math.max(max, piece.id), 0) + 1;
  const ids = new Map<Square, number>();

  const mover = moved ? remaining.get(moved.from) : undefined;
  if (moved && mover && placed.some((piece) => piece.square === moved.to && piece.color === mover.color)) {
    ids.set(moved.to, mover.id);
    remaining.delete(moved.from);
  }
  for (const piece of placed) {
    const same = remaining.get(piece.square);
    if (ids.has(piece.square) || same?.type !== piece.type || same.color !== piece.color) continue;
    ids.set(piece.square, same.id);
    remaining.delete(piece.square);
  }
  for (const piece of placed) {
    if (ids.has(piece.square)) continue;
    const match = [...remaining.values()].find((candidate) => candidate.type === piece.type && candidate.color === piece.color);
    ids.set(piece.square, match?.id ?? nextId++);
    if (match) remaining.delete(match.square);
  }

  return placed
    .map(({ square, type, color }) => ({ id: ids.get(square)!, square, type, color }))
    .sort((a, b) => a.id - b.id);
}

/** Chess as everywhere in the game. */
export const CHESS_RULES: BoardRules = { pieces: piecesOf, isOwnPiece, legalTargets, decideMove, applyMove, matedKing };
