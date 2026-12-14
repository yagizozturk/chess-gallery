import { describeMove, type MoveFacts, PIECE_VALUES } from "@/features/puzzle/board/effects/analysis";
import { nextCombo } from "@/features/puzzle/board/effects/combo";
import type { BoardEvent, BoardEvents, Mover } from "@/features/puzzle/board/effects/events";
import { LAND_AFTER_SLIDE_MS } from "@/features/puzzle/board/effects/timing";
import type { BoardMove } from "@/features/puzzle/board/gallery-board";
import type { Uci } from "@/features/puzzle/engine/uci";

// =================================================================================================
// Turns the moments of a puzzle into board events (specs/019-board-effects). The puzzle player calls
// it where it decides (setup move, verdict on a move, reply, start over); this file decides what each
// moment shows. Keeps what the events need across moves: the combo. No UI and no animation here.
// =================================================================================================

export type PuzzleEffects = {
  /** The other side's move (the setup move, a reply), about to slide from its square. */
  opponentMove: (fenBefore: string, uci: Uci) => void;
  /** A right move of the player; `solved` when it ends the puzzle. */
  playerMove: (move: BoardMove, solved: boolean) => void;
  /** A wrong move of the player, taken back right after: none of its captures or checks count. */
  wrongMove: (move: BoardMove) => void;
  /** The puzzle starts over. */
  reset: () => void;
};

/** What any move shows, whoever played it: the move, the piece it takes, the check it gives. */
export function moveEvents(facts: MoveFacts, mover: Mover, travelMs: number): BoardEvent[] {
  const at = travelMs;
  const events: BoardEvent[] = [
    { type: "move", mover, from: facts.from, to: facts.to, piece: facts.piece, color: facts.color, travelMs, at },
  ];
  if (facts.captured) {
    const { square, piece, color } = facts.captured;
    // Only the player's queen and rook takes are celebrated (spec: Kararlar).
    const big = mover === "player" && (piece === "q" || piece === "r");
    events.push({ type: "capture", mover, square, piece, color, value: PIECE_VALUES[piece], big, at });
  }
  if (facts.check) {
    events.push({ type: "check", king: facts.check.king, attackers: facts.check.attackers, mate: facts.mate, at });
  }
  return events;
}

export function createPuzzleEffects(events: BoardEvents): PuzzleEffects {
  let combo = 0;

  return {
    opponentMove(fenBefore, uci) {
      const facts = describeMove(fenBefore, uci);
      if (facts) events.emit(moveEvents(facts, "opponent", LAND_AFTER_SLIDE_MS));
    },

    playerMove(move, solved) {
      combo = nextCombo(combo, "correct");
      const at = move.slideMs;
      const facts = describeMove(move.fenBefore, move.uci);
      events.emit([
        ...(facts ? moveEvents(facts, "player", at) : []),
        // Every right move but the last is the only one that wins there: critical (spec: Kararlar).
        { type: "correct", square: move.to, combo, critical: !solved, at },
      ]);
    },

    wrongMove(move) {
      combo = nextCombo(combo, "wrong");
      events.emit([{ type: "wrong", square: move.to, at: move.slideMs }]);
    },

    reset() {
      combo = nextCombo(combo, "reset");
      events.emit([{ type: "reset", at: 0 }]);
    },
  };
}
