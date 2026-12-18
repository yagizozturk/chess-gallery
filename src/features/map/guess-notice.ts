import type { JourneySection } from "@/api/types";

/** The open tile at which the map says "You can guess the painting's name!" (the 4th). */
export const GUESS_NOTICE_TILES = 4;

/**
 * Whether the map announces the guess after a solve that opened a tile. Guessing opens with the first
 * tile, but one tile shows too little to guess from: the notice waits until the solve opens the 4th,
 * and only if the painting is still unguessed. Its tile count is after the solve.
 */
export function announcesGuess(section: Pick<JourneySection, "tiles_open" | "can_guess">): boolean {
  return section.can_guess && section.tiles_open === GUESS_NOTICE_TILES;
}
