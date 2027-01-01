import { afterMove, isMate, kingOf, legalMoves, readPosition, writePosition } from "@/features/basics/lesson-rules";
import type { BoardRules } from "@/features/puzzle/board/board-rules";
import { parseUci, toUci } from "@/features/puzzle/engine/uci";

/**
 * The board's rules in a lesson (specs/038-learn-the-basics): a position may have no king, and a piece goes
 * wherever it is put, so that the lesson can say why it may not and slide it back (use-lesson-player.ts).
 * Only its own squares' dots show where it may. White is always to move, and a pawn on the last row becomes
 * a queen on its own: the lesson does that too.
 */
export const LESSON_BOARD_RULES: BoardRules = {
  pieces: (fen) => [...readPosition(fen)].map(([square, { type, color }]) => ({ square, type, color })),
  isOwnPiece: (fen, square) => readPosition(fen).get(square)?.color === "w",
  legalTargets(fen, from) {
    const position = readPosition(fen);
    return legalMoves(position, from).map((square) => ({ square, capture: position.has(square) }));
  },
  decideMove: (fen, from, to) => (readPosition(fen).get(to)?.color === "w" ? { kind: "illegal" } : { kind: "move", uci: toUci({ from, to }) }),
  applyMove(fen, uci) {
    const move = parseUci(uci);
    const position = readPosition(fen);
    return position.has(move.from) ? { fen: writePosition(afterMove(position, move.from, move.to)), move } : null;
  },
  matedKing(fen) {
    const position = readPosition(fen);
    return isMate(position, "b") ? kingOf(position, "b") : null;
  },
};
