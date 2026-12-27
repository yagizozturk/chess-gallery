import { Chess, type Square } from "chess.js";

/**
 * Every square a check (or mate) of the side to move lands on, each once, in board order (a1, a2 … h8):
 * the answer of Check Bombs (specs/034-bonus-games). From chess.js' legal moves, so discovered checks,
 * promotions (four moves, one square), castling (the king's square) and en passant are all in.
 * The content script writes it to bonus_games.answer_squares; the app works it out again for the feedback
 * on each tap, and the server checks the game against its own copy.
 */
export function checkSquares(fen: string): Square[] {
  const squares = new Set<Square>();
  for (const move of new Chess(fen).moves({ verbose: true })) {
    if (/[+#]$/.test(move.san)) squares.add(move.to);
  }
  return [...squares].sort();
}
