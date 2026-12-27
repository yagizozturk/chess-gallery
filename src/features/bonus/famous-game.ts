import { Chess } from "chess.js";

// A famous game's puzzle, cut out of its moves (specs/034-bonus-games). assets/bonus/famous-games.json is
// edited by hand; `npm run bonus:famous` reads it with this, so chess.js checks every move.

type Text = { en: string; tr: string };

export type FamousGameEntry = {
  /** Its own short name (a-z, 0-9, -): the same key is the same game when the script runs again. */
  key: string;
  white: string;
  black: string;
  year: number | null;
  /** The tournament or match; null when there was none, or it is not certain. */
  event: string | null;
  title: Text;
  description: Text;
  /** The game's moves, from the start, as in a PGN ("1. e4 e5 2. Nf3 …"). */
  moves: string;
  /** The first move the player has to find: "16w" (White's 16th) or "23b". */
  from: string;
  /** The last one, the same way; without it, the side's last move of the game. */
  to?: string;
};

export type FamousGamePuzzle = { startFen: string; setupMove: string | null; moves: string };

function plyOf(value: string): number {
  const match = /^([1-9]\d*)([wb])$/.exec(value);
  if (!match) throw new Error(`"${value}" is not a move: write "16w" for White's 16th move, "23b" for Black's 23rd`);
  return (Number(match[1]) - 1) * 2 + (match[2] === "b" ? 1 : 0);
}

/** The puzzle of a game: the position before the opponent's last move, that move, and the line. Throws on a wrong move. */
export function famousGamePuzzle(entry: Pick<FamousGameEntry, "moves" | "from" | "to">): FamousGamePuzzle {
  const chess = new Chess();
  chess.loadPgn(entry.moves);
  const history = chess.history({ verbose: true });
  const first = plyOf(entry.from);
  let last = entry.to ? plyOf(entry.to) : history.length - 1;
  // Without `to` the game may end on the other side's move: the player's last one before it.
  if (!entry.to && (last - first) % 2 !== 0) last -= 1;
  if (first >= history.length || last >= history.length) throw new Error(`the game has ${history.length} moves (both sides counted); from/to is past its end`);
  if (last < first || (last - first) % 2 !== 0) throw new Error("from and to must be moves of the same side, in order");
  const setup = first > 0 ? history[first - 1]! : null;
  return {
    startFen: setup ? setup.before : history[first]!.before,
    setupMove: setup ? setup.lan : null,
    moves: history.slice(first, last + 1).map((move) => move.lan).join(" "),
  };
}
