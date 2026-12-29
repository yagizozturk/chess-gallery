// When the bombs of Check bombs go off at the end of the game (specs/036-bonus-games): one after the
// other, in the order they were laid.

/** From the end of the game to the first explosion: time to see the squares that were missed. */
const FUSE_MS = 700;
/** Between two explosions. */
const STAGGER_MS = 170;
/** One explosion, from the swelling bomb to the last spark. */
export const BLAST_MS = 760;
/** The scorched board stays this long before the result. */
const REST_MS = 900;
/** With Reduce Motion on nothing goes off: the end of the game stays this long. */
const STILL_MS = 1800;

export function blastDelay(index: number): number {
  return FUSE_MS + index * STAGGER_MS;
}

/** From the end of the game to its result. */
export function blastTotal(bombs: number, reduceMotion: boolean): number {
  return reduceMotion ? STILL_MS : blastDelay(bombs - 1) + BLAST_MS + REST_MS;
}
