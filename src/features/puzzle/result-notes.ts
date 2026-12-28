import type { BrushOutcome, SaveAttemptResult } from "@/api/types";

// What the result screen says (specs/035-title-bar). Plain data, so the tests read it without the screen.

/** The title of the screen. solved: earned, a replay or an already lost puzzle; quit: given up. */
export type ResultHeading = "solved" | "hinted" | "hard" | "quit";

export type ResultView = {
  heading: ResultHeading;
  /** The number in the tube's bowl: what the total moved by, bonuses included. null: no number. */
  net: number | null;
  /** A painting or achievement bonus is part of the number. */
  bonus: boolean;
  /** The painting starts large, its new tile opening; else it stands small from the start. */
  opensTile: boolean;
};

/** An older server says no outcome: whatever came is what was earned. */
function outcomeOf(result: SaveAttemptResult): BrushOutcome {
  return result.coins.outcome ?? (result.coins.total > 0 ? "gain" : "replay");
}

export function resultView(result: SaveAttemptResult): ResultView {
  const { coins } = result;
  const outcome = outcomeOf(result);
  const quit = result.quit === true;
  const net = coins.total - (coins.lost ?? 0);
  const bonus = coins.final_bonus + coins.full_collection + coins.achievements > 0;
  // Two hints: "0" is the news. A loss that found the total on its threshold, a replay: no number.
  const quiet = net === 0 && outcome !== "hints";
  return {
    heading: quit ? "quit" : outcome === "loss" ? "hard" : outcome === "hints" ? "hinted" : "solved",
    net: result.pending || quiet ? null : net,
    bonus: !result.pending && bonus,
    opensTile: result.revealed_tile_index !== null,
  };
}

/** "+12", "−4", "0", with a real minus sign. */
export const formatNet = (net: number): string => (net > 0 ? `+${net}` : net < 0 ? `−${Math.abs(net)}` : "0");

/**
 * The solve's accuracy, 0–100: each wrong move per player move takes up to 70, each hint up to 50 (the
 * same figure as private.puzzle_coins puts in the breakdown). Shown only: the brushes do not follow it.
 */
export function solveAccuracy(counts: { correctMoveCount: number; wrongMoveCount: number; hintCount: number }): number {
  const moves = Math.max(counts.correctMoveCount, 1);
  const accuracy = 100 - Math.min(counts.wrongMoveCount / moves, 1) * 70 - Math.min(counts.hintCount / moves, 1) * 50;
  return Math.round(Math.min(100, Math.max(0, accuracy)));
}

/** The time on the result screen: whole seconds under a minute ("24" → "24s"), then "m:ss". */
export function formatSolveTime(seconds: number): { minutes: number; seconds: number } | { seconds: number } {
  const whole = Math.max(0, Math.round(seconds));
  if (whole < 60) return { seconds: whole };
  return { minutes: Math.floor(whole / 60), seconds: whole % 60 };
}
