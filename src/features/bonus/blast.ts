// When the bombs of Check Bombs go off at the end of the game (specs/034-bonus-games): one after the
// other, in the order they were laid.

/** From the last tap to the first explosion. */
const FUSE_MS = 350;
/** Between two explosions. */
const STAGGER_MS = 170;
/** One explosion, from the swelling bomb to the last spark. */
export const BLAST_MS = 620;
/** The scorched board stays this long before the result. */
const REST_MS = 450;
/** With no bomb to go off (or Reduce Motion on), the end of the game stays this long. */
const QUIET_MS = 900;

export function blastDelay(index: number): number {
  return FUSE_MS + index * STAGGER_MS;
}

/** From the end of the game to its result. */
export function blastTotal(bombs: number, reduceMotion: boolean): number {
  return bombs === 0 || reduceMotion ? QUIET_MS : blastDelay(bombs - 1) + BLAST_MS + REST_MS;
}
