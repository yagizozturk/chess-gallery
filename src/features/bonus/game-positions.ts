import { Chess, type Square } from "chess.js";

import { checkSquares } from "./check-squares";

// Check bombs' and Find the blunder's positions, cut out of a puzzle (specs/036-bonus-games). Used by the
// content script (scripts/generate-bonus-games.ts); imports are relative for its sake.

/** A puzzle's line: the setup move is the opponent's, `moves` starts with the player's (UCI). */
export type PuzzleLine = { startFen: string; setupMove: string | null; moves: string[] };
export type BombsPosition = { fen: string; squares: Square[] };
export type BlunderPosition = { fen: string; square: Square; punishment: string[] };

const MIN_BOMBS = 3;
const MAX_BOMBS = 7;
/** The opponent's pieces, king included: fewer make the blunder an easy guess. */
const MIN_SUSPECTS = 4;

const play = (chess: Chess, uci: string) => chess.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] });

/** The position alone: no castling, en passant square or move counters, which could tell what was played last. */
function bareFen(chess: Chess): string {
  const [board, turn] = chess.fen().split(" ");
  return `${board} ${turn} - - 0 1`;
}

/** The first position of the line, the player to move and not in check, with 3 to 7 squares to give check on. */
export function bombsPosition({ startFen, setupMove, moves }: PuzzleLine): BombsPosition | null {
  const chess = new Chess(startFen);
  if (setupMove) play(chess, setupMove);
  for (let ply = 0; ply < moves.length; ply++) {
    // In check most moves are out: a dull hunt.
    if (ply % 2 === 0 && !chess.isCheck()) {
      const fen = bareFen(chess);
      const squares = checkSquares(fen);
      if (squares.length >= MIN_BOMBS && squares.length <= MAX_BOMBS) return { fen, squares };
    }
    play(chess, moves[ply]!);
  }
  return null;
}

/**
 * The position after the setup move, which in a tactics puzzle is the opponent's mistake. Not when the
 * position would give the piece away (it checks, it has just been promoted, there are few pieces) or when
 * no single piece moved (castling).
 */
export function blunderPosition({ startFen, setupMove, moves }: PuzzleLine): BlunderPosition | null {
  if (!setupMove) return null;
  const chess = new Chess(startFen);
  const blunder = play(chess, setupMove);
  if (blunder.isKingsideCastle() || blunder.isQueensideCastle() || blunder.isPromotion() || chess.isCheck()) return null;
  const suspects = chess.board().flat().filter((piece) => piece?.color === blunder.color);
  if (suspects.length < MIN_SUSPECTS) return null;
  const fen = bareFen(chess);
  const line = new Chess(fen);
  try {
    for (const move of moves) play(line, move);
  } catch {
    return null; // The punishment castles or takes en passant.
  }
  return { fen, square: blunder.to, punishment: moves };
}
