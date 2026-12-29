import { CheckBombsGame } from "@/features/bonus/games/check-bombs";
import { FindBlunderGame } from "@/features/bonus/games/find-blunder";
import type { BonusGameProps } from "@/features/bonus/games/types";

/** The game of a try. */
export function BonusGameView({ start, ...props }: BonusGameProps) {
  switch (start.type) {
    case "check_bombs":
      return <CheckBombsGame start={start} {...props} />;
    case "find_blunder":
      return <FindBlunderGame start={start} {...props} />;
    default:
      return null;
  }
}
