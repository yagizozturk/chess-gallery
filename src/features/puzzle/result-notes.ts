import type { BrushOutcome, JourneySection, SaveAttemptResult } from "@/api/types";

// What the result screen says (specs/035-title-bar). Plain data, so the tests read it without the screen.

/** The title of the screen. solved: earned, a replay or an already lost puzzle. */
export type ResultHeading = "solved" | "hinted" | "hard";

export type ResultView = {
  heading: ResultHeading;
  /** The number in the tube's bowl: what the total moved by, bonuses included. null: no number. */
  net: number | null;
  /** A painting or achievement bonus is part of the number. */
  bonus: boolean;
  /** 2 when a wheel's x2 doubled what the puzzle earned (specs/036-bonus-games), else 1. */
  multiplier: number;
};

/** An older server says no outcome: whatever came is what was earned. */
function outcomeOf(result: SaveAttemptResult): BrushOutcome {
  return result.coins.outcome ?? (result.coins.total > 0 ? "gain" : "replay");
}

export function resultView(result: SaveAttemptResult): ResultView {
  const { coins } = result;
  const outcome = outcomeOf(result);
  const net = coins.total - (coins.lost ?? 0);
  const bonus = coins.final_bonus + coins.full_collection + coins.achievements > 0;
  // Two hints: "0" is the news. A loss that found the total on its threshold, a replay: no number.
  const quiet = net === 0 && outcome !== "hints";
  return {
    heading: outcome === "loss" ? "hard" : outcome === "hints" ? "hinted" : "solved",
    net: result.pending || quiet ? null : net,
    bonus: !result.pending && bonus,
    multiplier: coins.puzzle > 0 ? (coins.multiplier ?? 1) : 1,
  };
}

/**
 * How much of the painting this solve has opened: the steps solved, whether the painting was named before or
 * not. The section may be the one from before the save or the one fetched after it.
 */
export function pieceProgress(section: Pick<JourneySection, "tiles" | "tiles_open" | "total_tiles">, tileIndex: number): { before: number; after: number; total: number } {
  const counted = section.tiles.some((tile) => tile.tile_index === tileIndex);
  const after = Math.min(section.total_tiles, section.tiles_open + (counted ? 0 : 1));
  return { before: after - 1, after, total: section.total_tiles };
}

/** One of the three things the player's own play adds to the brushes. */
export type SolveMark = {
  kind: "clean" | "speed" | "streak";
  /** 0 to 1; 1: nothing was left on the table here. */
  fill: number;
};

export type SolveMarks = {
  marks: SolveMark[];
  /** Clean solves in a row the player came with, up to STREAK_FULL. */
  streak: number;
  /** A loss: the marks earned nothing, so they stand empty and dim. */
  dim: boolean;
  /** All three full: the most this puzzle could give. */
  masterpiece: boolean;
};

// How far private.puzzle_coins moves each factor: the time from 0.8 to 1, the streak from 1 to 1.5 (0.1 a solve).
const SLOWEST = 0.8;
const STREAK_STEP = 0.1;
/** Clean solves in a row before this one that fill the streak. */
export const STREAK_FULL = 5;

/**
 * The three marks under the tube: clean (no wrong move, no hint), speed, streak. The puzzle's difficulty counts
 * too but is not the player's doing, so it is not shown. null when nothing was at stake or it is not known yet.
 */
export function solveMarks(result: SaveAttemptResult): SolveMarks | null {
  const { breakdown } = result.coins;
  if (result.pending) return null;
  if (outcomeOf(result) === "loss") {
    const marks = (["clean", "speed", "streak"] as const).map((kind) => ({ kind, fill: 0 }));
    return { marks, streak: 0, dim: true, masterpiece: false };
  }
  if (!breakdown || breakdown.hints === undefined) return null;
  const share = (value: number) => Math.min(1, Math.max(0, Math.round(value * 1000) / 1000));
  const streak = Math.min(STREAK_FULL, Math.max(0, Math.round((breakdown.streak - 1) / STREAK_STEP)));
  const marks: SolveMark[] = [
    { kind: "clean", fill: share(breakdown.hints) },
    { kind: "speed", fill: share((breakdown.time - SLOWEST) / (1 - SLOWEST)) },
    { kind: "streak", fill: streak / STREAK_FULL },
  ];
  return { marks, streak, dim: false, masterpiece: marks.every((mark) => mark.fill === 1) };
}

/** A solve that could earn nothing: why, and the accuracy (0 to 1) for its one bar. */
export type QuietSolve = { reason: "replay" | "spent"; accuracy: number };

/**
 * A replay, or a puzzle that already cost brushes, solved: no brush bars (the server sends no breakdown),
 * only the accuracy as a bar, and a line saying nothing is earned. null otherwise.
 */
export function quietSolve(result: SaveAttemptResult, accuracy: number): QuietSolve | null {
  if (result.pending) return null;
  const outcome = outcomeOf(result);
  if (outcome !== "replay" && outcome !== "spent") return null;
  const shown = result.coins.breakdown?.accuracy ?? accuracy;
  return { reason: outcome, accuracy: Math.min(1, Math.max(0, Math.round(shown) / 100)) };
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
