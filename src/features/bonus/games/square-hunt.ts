import type { Square } from "chess.js";

// Check bombs' rules on the screen (specs/036-bonus-games): the player taps squares until every answer is
// found, too many are wrong or the time is up. Plain data; the server goes over the tapped squares again.

export type SquareHunt = {
  readonly answers: readonly Square[];
  /** The hunt is lost at this many wrong squares. */
  readonly maxWrong: number;
  readonly found: readonly Square[];
  readonly wrong: readonly Square[];
  readonly status: "playing" | "won" | "lost";
};

export function startHunt(answers: readonly Square[], maxWrong: number): SquareHunt {
  return { answers, maxWrong, found: [], wrong: [], status: "playing" };
}

/** A tap. A square tapped before, or a tap once the hunt is over, changes nothing. */
export function tapSquare(hunt: SquareHunt, square: Square): { hunt: SquareHunt; outcome: "right" | "wrong" | "ignored" } {
  if (hunt.status !== "playing" || hunt.found.includes(square) || hunt.wrong.includes(square)) return { hunt, outcome: "ignored" };
  if (hunt.answers.includes(square)) {
    const found = [...hunt.found, square];
    return { hunt: { ...hunt, found, status: found.length === hunt.answers.length ? "won" : "playing" }, outcome: "right" };
  }
  const wrong = [...hunt.wrong, square];
  return { hunt: { ...hunt, wrong, status: wrong.length >= hunt.maxWrong ? "lost" : "playing" }, outcome: "wrong" };
}

export function timeUp(hunt: SquareHunt): SquareHunt {
  return hunt.status === "playing" ? { ...hunt, status: "lost" } : hunt;
}

/** What submit_check_bombs takes. */
export function tappedSquares(hunt: SquareHunt): Square[] {
  return [...hunt.found, ...hunt.wrong];
}

/** What a lost hunt left to find; nothing while it goes on. */
export function missedSquares(hunt: SquareHunt): Square[] {
  return hunt.status === "lost" ? hunt.answers.filter((square) => !hunt.found.includes(square)) : [];
}
