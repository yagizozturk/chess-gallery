import { CheckBombsGame } from "@/features/bonus/games/check-bombs";
import { FamousGame } from "@/features/bonus/games/famous-game";
import { FindBlunderGame } from "@/features/bonus/games/find-blunder";
import { OpeningGame } from "@/features/bonus/games/opening";
import type { BonusGameProps } from "@/features/bonus/games/types";

/** The game of a try. */
export function BonusGameView({ start, ...props }: BonusGameProps) {
  switch (start.type) {
    case "check_bombs":
      return <CheckBombsGame start={start} {...props} />;
    case "find_blunder":
      return <FindBlunderGame start={start} {...props} />;
    case "famous_game":
      return props.info.game?.type === "famous_game" ? <FamousGame start={start} game={props.info.game.details} onDone={props.onDone} /> : null;
    case "opening":
      return <OpeningGame start={start} again={props.again} onDone={props.onDone} />;
  }
}
