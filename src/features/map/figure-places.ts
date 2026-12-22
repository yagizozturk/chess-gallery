// =================================================================================================
// The figures beside the route (assets/map/right-left): a few, at random, in the hollows of the S that
// have no decoration from the database. One per section, two from FIGURE_PAIR_STEPS steps; the bricks
// of the wall fill the other hollows. A figure stands only in a hollow on its side of the screen
// (left, right, or any). Plain data, so the tests read it without the assets.
// =================================================================================================

import type { FigureSide } from "@/api/types";

/** The side of a free hollow, or null when it has a decoration or is too small. */
export type FreeHollow = "left" | "right" | null;

/** Whether a figure drawn for `figure` may stand in a hollow on `hollow`. */
export function fitsSide(figure: FigureSide | undefined, hollow: "left" | "right"): boolean {
  return figure === undefined || figure === "any" || figure === hollow;
}

/** A section this long gets a second figure. */
export const FIGURE_PAIR_STEPS = 15;
/** A hollow smaller than this has no room for a figure. */
export const MIN_FIGURE_SIZE = 64;

/** How many figures a section with this many steps gets. */
export function figureCount(steps: number): number {
  return steps >= FIGURE_PAIR_STEPS ? 2 : 1;
}

/** A small seeded random generator (mulberry32): the same seed gives the same figures. */
export function seededRandom(seed: string): () => number {
  let state = 2166136261;
  for (let i = 0; i < seed.length; i++) state = Math.imul(state ^ seed.charCodeAt(i), 16777619);
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffled<T>(items: readonly T[], random: () => number): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
}

/**
 * Which figure stands in which bend of a section: bend → figure index. `free[bend]`: the side of the
 * hollow, or null when it has a decoration or is too small. `figures`: each figure's side. A hollow
 * gets only a figure drawn for its side, so a hollow no figure fits stays empty. Two figures are not
 * put in neighbouring bends when there is a choice, and they are not the same figure when there are others.
 */
export function placeFigures(
  steps: number,
  free: readonly FreeHollow[],
  figures: readonly (FigureSide | undefined)[],
  random: () => number,
): Map<number, number> {
  const placed = new Map<number, number>();
  const candidates = shuffled(
    free.flatMap((side, bend) => (side && figures.some((figure) => fitsSide(figure, side)) ? [bend] : [])),
    random,
  );
  const bends: number[] = [];
  for (const bend of candidates) {
    if (bends.length >= figureCount(steps)) break;
    if (bends.every((other) => Math.abs(other - bend) >= 2)) bends.push(bend);
  }
  // Too few hollows apart from each other: take what is left.
  for (const bend of candidates) {
    if (bends.length >= figureCount(steps)) break;
    if (!bends.includes(bend)) bends.push(bend);
  }
  const order = shuffled(
    Array.from({ length: figures.length }, (_, index) => index),
    random,
  );
  for (const bend of bends) {
    const fits = order.filter((index) => fitsSide(figures[index], free[bend]!));
    const used = new Set(placed.values());
    placed.set(bend, fits.find((index) => !used.has(index)) ?? fits[0]!);
  }
  return placed;
}
