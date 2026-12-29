import type { Uci } from "@/features/puzzle/engine/uci";

// What the opening's test sends to the server, which works out the accuracy (specs/036-bonus-games).

export type TestLog = {
  /** Every move the player tried, in order. */
  readonly moves: readonly Uci[];
  /** Which of their moves had a hint (1: the first). */
  readonly hinted: readonly number[];
  readonly found: number;
  /** The move being looked for was missed. */
  readonly missed: boolean;
};

export const EMPTY_LOG: TestLog = { moves: [], hinted: [], found: 0, missed: false };

export function logMove(log: TestLog, move: Uci, right: boolean): TestLog {
  return { ...log, moves: [...log.moves, move], found: log.found + (right ? 1 : 0), missed: !right };
}

export function logHint(log: TestLog): TestLog {
  return log.hinted.includes(log.found + 1) ? log : { ...log, hinted: [...log.hinted, log.found + 1] };
}

/** The move being looked for is worth only half a point now: missed, or hinted. */
export function isHalf(log: TestLog): boolean {
  return log.missed || log.hinted.includes(log.found + 1);
}
