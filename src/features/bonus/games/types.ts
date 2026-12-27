import type { BonusAnswer, BonusInfo, BonusStart } from "@/api/types";

/** A game on the bonus screen: one try, from its position to the server's verdict. A new try remounts it. */
export type BonusGameProps = {
  start: BonusStart;
  /** What the player was told before Play: the players of a famous game, the prize. */
  info: BonusInfo;
  /** The try is over (won or lost) and the game has shown what it had to show. */
  onDone: (answer: BonusAnswer) => void;
};
