import type { Square } from "chess.js";

import { applyMove } from "@/features/puzzle/board/board-rules";
import { parseUci, type Uci } from "@/features/puzzle/engine/uci";

// A game the player can look back through (specs/036-bonus-games), as pure functions. It holds only the
// moves that were on the board, so there is nothing to go forward to past the latest one: the client does
// not have a move the player has not found.

export type Timeline = {
  /** Every position reached, the first one included. */
  readonly fens: readonly string[];
  /** moves[i] leads from fens[i] to fens[i + 1]. */
  readonly moves: readonly Uci[];
  /** The position on the board, an index of `fens`. */
  readonly at: number;
};

export type Shown = { fen: string; lastMove: { from: Square; to: Square } | null };

export function startTimeline(fen: string): Timeline {
  return { fens: [fen], moves: [], at: 0 };
}

/** The moves played on from the latest position; the board goes to the new latest one. */
export function addMoves(timeline: Timeline, moves: readonly Uci[]): Timeline {
  const fens = [...timeline.fens];
  for (const move of moves) {
    const played = applyMove(fens.at(-1)!, move);
    if (!played) throw new Error(`Illegal move in the game: ${move}`);
    fens.push(played.fen);
  }
  return { fens, moves: [...timeline.moves, ...moves], at: fens.length - 1 };
}

/** One move back or forward; it stops at the first and at the latest position. */
export function lookFurther(timeline: Timeline, by: -1 | 1): Timeline {
  const at = Math.min(Math.max(timeline.at + by, 0), timeline.moves.length);
  return at === timeline.at ? timeline : { ...timeline, at };
}

export const isAtStart = (timeline: Timeline) => timeline.at === 0;
export const isAtLatest = (timeline: Timeline) => timeline.at === timeline.moves.length;

/** What the board shows at a position; the current one, if not told which. */
export function shownAt({ fens, moves, at }: Timeline, index = at): Shown {
  const last = moves[index - 1];
  const { from, to } = last ? parseUci(last) : {};
  return { fen: fens[index]!, lastMove: from && to ? { from, to } : null };
}
