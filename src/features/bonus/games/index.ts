import type { ComponentType } from "react";

import type { BonusGameType } from "@/api/types";
import { BonusPuzzleGame } from "@/features/bonus/games/bonus-puzzle";
import { CheckBombsGame } from "@/features/bonus/games/check-bombs";
import { FindBlunderGame } from "@/features/bonus/games/find-blunder";
import type { BonusGameProps } from "@/features/bonus/games/types";

/** The screen of each game type. A new type of the database's enum does not compile without one. */
export const BONUS_GAMES: Record<BonusGameType, ComponentType<BonusGameProps>> = {
  check_bombs: CheckBombsGame,
  find_blunder: FindBlunderGame,
  finish_like_master: BonusPuzzleGame,
  famous_game: BonusPuzzleGame,
};
