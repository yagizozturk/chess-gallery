import { Chess } from "chess.js";

// An opening of assets/bonus/openings.json (specs/036-bonus-games), checked. The content script reads the
// file with it.

export type OpeningEntry = {
  /** Its own short name (a-z, 0-9, -): the same key is the same game when the script runs again. */
  key: string;
  name: string;
  /** Whose moves the player learns. */
  side: "white" | "black";
  /** From the first move to the player's last one. */
  moves: {
    /** As in a PGN: "Nf3", "O-O". */
    move: string;
    /** What the Master says about it, the other side's moves too. */
    comment: string;
  }[];
  /** The comments were read and approved: only then may the opening go to the cloud. */
  approved: boolean;
};

export type Opening = {
  /** UCI. */
  moves: string[];
  /** 0: the player starts, 1: the other side does. */
  firstPly: number;
  comments: string[];
};

/** The bubble has room for three short lines. */
export const COMMENT_MAX = 90;

/** Throws, saying why, when chess.js or a rule of the game says no. */
export function readOpening({ side, moves }: Pick<OpeningEntry, "side" | "moves">): Opening {
  const chess = new Chess();
  const uci = moves.map(({ move, comment }, i) => {
    const at = `${Math.floor(i / 2) + 1}${i % 2 === 0 ? "." : "..."} ${move}`;
    const played = chess.moves({ verbose: true }).find((legal) => legal.san === move);
    if (!played) throw new Error(`${at} cannot be played`);
    chess.move(played.san);
    if (!comment?.trim()) throw new Error(`${at} has no comment`);
    if (comment.length > COMMENT_MAX) throw new Error(`${at}: the comment has ${comment.length} letters, at most ${COMMENT_MAX} fit`);
    return played.lan;
  });
  const firstPly = side === "white" ? 0 : 1;
  if (uci.length <= firstPly || (uci.length - firstPly) % 2 === 0) throw new Error("the last move must be the player's");
  return { moves: uci, firstPly, comments: moves.map(({ comment }) => comment.trim()) };
}

/** The keys that may not be loaded there: an opening goes to the cloud only once its comments are approved. */
export function unapprovedFor(target: "local" | "remote", entries: readonly OpeningEntry[]): string[] {
  return target === "remote" ? entries.filter((entry) => entry.approved !== true).map((entry) => entry.key) : [];
}
