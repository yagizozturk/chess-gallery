import { Chess } from "chess.js";

// A famous game of assets/bonus/famous-games.json (specs/036-bonus-games), checked and cut in two: the
// moves the player watches, and the ones they find. The content script reads the file with it.

export type FamousGameEntry = {
  /** Its own short name (a-z, 0-9, -): the same key is the same game when the script runs again. */
  key: string;
  title: string;
  description: string;
  white: string;
  black: string;
  /** For "Now you are …". */
  whiteShort: string;
  blackShort: string;
  /** null when it is not certain. */
  year: number | null;
  /** The tournament; null when there was none, or it is not certain. */
  event: string | null;
  /** From the first move to the last one the player finds, as in a PGN: "1. e4 e5 2. Nf3 …". */
  moves: string;
  /** The first move the player finds: "16w" is White's 16th, "23b" Black's 23rd. */
  from: string;
  /** Where the moves were checked: two pages at least. */
  sources: string[];
};

export type FamousGame = {
  /** UCI, the whole game. */
  moves: string[];
  /** How many of them are watched. */
  firstPly: number;
  /** UCI: the moves that mate as well as the last one, and are right too. */
  otherMates: string[];
};

export const MOVES_TO_FIND = { min: 2, max: 5 };

/** "16w" → 30: how many moves come before it. */
export function plyOf(move: string): number {
  const match = /^([1-9]\d*)([wb])$/.exec(move);
  if (!match) throw new Error(`from is "${move}": write "16w" for White's 16th move, "23b" for Black's 23rd`);
  return (Number(match[1]) - 1) * 2 + (match[2] === "b" ? 1 : 0);
}

/** Throws, saying why, when chess.js or a rule of the game says no. */
export function famousGame({ moves, from }: Pick<FamousGameEntry, "moves" | "from">): FamousGame {
  const chess = new Chess();
  chess.loadPgn(moves);
  const history = chess.history({ verbose: true });
  const firstPly = plyOf(from);
  const left = history.length - firstPly;
  if (left <= 0) throw new Error(`from is past the end: the game has ${history.length} moves, both sides counted`);
  if (left % 2 === 0) throw new Error("the last move must be the player's");
  const toFind = (left + 1) / 2;
  if (toFind < MOVES_TO_FIND.min || toFind > MOVES_TO_FIND.max) {
    throw new Error(`${toFind} moves to find: there must be ${MOVES_TO_FIND.min} to ${MOVES_TO_FIND.max}`);
  }
  const last = history.at(-1)!;
  const otherMates = chess.isCheckmate()
    ? new Chess(last.before)
        .moves({ verbose: true })
        .filter((move) => move.san.endsWith("#") && move.lan !== last.lan)
        .map((move) => move.lan)
    : [];
  return { moves: history.map((move) => move.lan), firstPly, otherMates };
}
