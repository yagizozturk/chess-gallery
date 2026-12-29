import type { BonusInfo, BonusStart, BonusVerdict } from "@/api/types";

/** A game on the bonus screen: one try, from its position to the server's verdict. A new try remounts it. */
export type BonusGameProps<Start extends BonusStart = BonusStart> = {
  start: Start;
  /** What the player was told before Play. */
  info: BonusInfo;
  /** Tried again right after an ended try. */
  again: boolean;
  /** The try is over, won or lost, and the game has shown what it had to show. */
  onDone: (verdict: BonusVerdict) => void;
};
