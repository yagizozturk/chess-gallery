import { Chess, type Color, type PieceSymbol, type Square } from "chess.js";

import { parseUci, type Uci } from "@/features/puzzle/engine/uci";

// =================================================================================================
// What a move does on the board, for the effects (specs/019-board-effects): the piece, what it takes,
// the check it gives, its notation. Pure functions over FENs, chess.js does the rules. JS thread only.
// =================================================================================================

/** Material values; the king has none (it cannot be taken). */
export const PIECE_VALUES: Record<PieceSymbol, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };

export type MoveFacts = {
  from: Square;
  to: Square;
  /** The piece that moved (a pawn when it promotes). */
  piece: PieceSymbol;
  color: Color;
  fenBefore: string;
  fenAfter: string;
  /** Standard notation with English letters: "Bf6", "Qxe8#". */
  san: string;
  /** "25." for a White move, "25..." for a Black one. */
  number: string;
  /** The piece taken and its square (behind the target square for en passant). */
  captured: { square: Square; piece: PieceSymbol; color: Color } | null;
  /** The king in check and every piece giving it (two in a double check). */
  check: { king: Square; attackers: Square[] } | null;
  mate: boolean;
  /** The other side's king after the move. */
  otherKing: Square | null;
};

export function other(color: Color): Color {
  return color === "w" ? "b" : "w";
}

/** The move's facts; null when the position or the move is not legal. */
export function describeMove(fenBefore: string, uci: Uci): MoveFacts | null {
  try {
    const chess = new Chess(fenBefore);
    const fullMove = chess.moveNumber();
    const move = chess.move(parseUci(uci));
    const captured = move.captured
      ? {
          square: move.isEnPassant() ? (`${move.to.charAt(0)}${move.from.charAt(1)}` as Square) : move.to,
          piece: move.captured,
          color: other(move.color),
        }
      : null;
    const [otherKing] = chess.findPiece({ type: "k", color: chess.turn() });
    const king = chess.inCheck() ? otherKing : undefined;
    return {
      from: move.from,
      to: move.to,
      piece: move.piece,
      color: move.color,
      fenBefore: move.before,
      fenAfter: move.after,
      san: move.san,
      number: move.color === "w" ? `${fullMove}.` : `${fullMove}...`,
      captured,
      check: king ? { king, attackers: chess.attackers(king, move.color) } : null,
      mate: chess.isCheckmate(),
      otherKing: otherKing ?? null,
    };
  } catch {
    return null;
  }
}
