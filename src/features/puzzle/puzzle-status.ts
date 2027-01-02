import type { TFunction } from "i18next";

import type { Phase, Side } from "@/features/puzzle/engine/puzzle-engine";
import type { MentorStatus } from "@/features/puzzle/mentor/mentor";
import type { MoveFeedback } from "@/features/puzzle/use-line-player";
import type { PuzzlePlayerStatus } from "@/features/puzzle/use-puzzle-player";
import { en } from "@/i18n/en";

// What the bubble over a step's puzzle says (specs/040-puzzle-screen-polish). Plain data, so the tests read it
// without the screen. The puzzle's theme is named here and nowhere else, and only once it is solved.

type SolvedTheme = keyof typeof en.puzzle.solvedThemes;

/** The theme has a sentence of its own. Not the phases of the game, "best move", an opening's name. */
export function hasSolvedTheme(slug: string | null | undefined): slug is SolvedTheme {
  return !!slug && Object.hasOwn(en.puzzle.solvedThemes, slug);
}

/** With hints still there, this wrong move brings the question whether the player wants one. */
const OFFER_HINT_AT = 3;

export type PuzzleMoment = {
  status: PuzzlePlayerStatus;
  /** null while the puzzle loads. */
  phase: Phase | null;
  side: Side;
  lastFeedback: MoveFeedback;
  /** The hint just taken. */
  lastHint: 1 | 2 | null;
  /** On this visit. */
  wrongMoves: number;
  hintsLeft: number;
  /** The puzzle started over after a long pause. */
  restarted: boolean;
  theme: string | null;
};

/** Whose move it is; what just happened takes its place until the next move. */
export function puzzleStatus(t: TFunction, moment: PuzzleMoment): MentorStatus {
  const { status, phase, lastFeedback, lastHint, theme } = moment;
  if (status === "loading") return { text: t("puzzle.status.loading"), tone: "plain" };
  if (status === "intro") return { text: t("puzzle.status.opponent"), tone: "plain" };
  if (status === "saving") return { text: t("puzzle.status.saving"), tone: "plain" };
  if (phase === "solved") {
    // Another checkmate than the puzzle's: its theme says nothing about the player's move.
    if (lastFeedback === "alternative") return { text: t("puzzle.status.alternative"), tone: "correct" };
    if (!hasSolvedTheme(theme)) return { text: t("puzzle.status.solved"), tone: "correct" };
    return { text: `${t("puzzle.status.solved")} ${t(`puzzle.solvedThemes.${theme}`)}`, tone: "correct", long: true, keep: true };
  }
  if (phase === "opponent") return { text: t("puzzle.status.opponent"), tone: "plain" };
  if (lastHint) return { text: t(lastHint === 1 ? "puzzle.status.hintPiece" : "puzzle.status.hintSquare"), tone: "plain", keep: true };
  if (lastFeedback === "moreHints") return { text: t("puzzle.status.moreHints"), tone: "plain", long: true, keep: true };
  if (lastFeedback === "wrong") {
    return moment.wrongMoves === OFFER_HINT_AT && moment.hintsLeft > 0
      ? { text: t("puzzle.status.offerHint"), tone: "wrong", keep: true }
      : { text: t("puzzle.status.wrong"), tone: "wrong" };
  }
  if (lastFeedback === "correct") return { text: t("puzzle.status.correct"), tone: "correct" };
  if (moment.restarted) return { text: t("puzzle.status.restarted"), tone: "plain" };
  return { text: t(`puzzle.toPlay.${moment.side}`), tone: "plain" };
}
