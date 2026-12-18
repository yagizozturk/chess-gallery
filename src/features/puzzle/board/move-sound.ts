import { describeMove } from "@/features/puzzle/board/effects/analysis";
import type { Uci } from "@/features/puzzle/engine/uci";

// Which sound a move makes on the board, the player's right moves and the other side's alike (a wrong
// move and the solving one have sounds of their own). One move can be several things at once; only the
// most important is heard: a combo of three or more, then a check, then a capture, then the move.

export type MoveSound = "move" | "capture" | "check" | "combo";

/** The combo sound plays from the third right move in a row on ("COMBO x3"). */
export const COMBO_SOUND_FROM = 3;

/** `combo`: the player's right moves in a row, this one included; 0 for the other side's moves. */
export function moveSound(fenBefore: string, uci: Uci, combo = 0): MoveSound {
  if (combo >= COMBO_SOUND_FROM) return "combo";
  const facts = describeMove(fenBefore, uci);
  if (facts?.check) return "check";
  if (facts?.captured) return "capture";
  return "move";
}
