// =================================================================================================
// The figures beside the route (assets/map/right-left), at random, in the hollows of the S that have
// no decoration from the database: with the decorations, FIGURE_SHARE of a section's hollows hold a
// picture; the others show the bare wall. A figure stands only in a hollow on its side of the screen
// (left, right, or any). Plain data, so the tests read it without the assets.
// =================================================================================================

import type { FigureSide } from "@/api/types";

/** The side of a free hollow, or null when it has a decoration or is too small. */
export type FreeHollow = "left" | "right" | null;

/** Whether a figure drawn for `figure` may stand in a hollow on `hollow`. */
export function fitsSide(figure: FigureSide | undefined, hollow: "left" | "right"): boolean {
  return figure === undefined || figure === "any" || figure === hollow;
}

/** The share of a section's hollows that hold a picture (a decoration or a figure). */
export const FIGURE_SHARE = 0.65;
/** A hollow smaller than this has no room for a figure. */
export const MIN_FIGURE_SIZE = 64;

/**
 * How many of `hollows` hold a picture: FIGURE_SHARE of them, the fraction rounded up or down at random
 * (4 hollows: 3 six times in ten, else 2), so the whole map comes out at FIGURE_SHARE.
 */
export function pictureCount(hollows: number, random: () => number): number {
  const exact = hollows * FIGURE_SHARE;
  const whole = Math.floor(exact);
  return whole + (random() < exact - whole ? 1 : 0);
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
 * hollow, or null when it has a decoration or is too small; `decorated`: how many hollows have a
 * decoration. Figures fill the free hollows until FIGURE_SHARE of the hollows hold a picture
 * (pictureCount). A hollow gets only a figure drawn for its side, so a hollow no figure fits stays
 * empty. Figures go apart first, then in neighbouring bends (on the other side of the screen), and two
 * hollows share a figure only when no other fits.
 */
export function placeFigures(
  free: readonly FreeHollow[],
  decorated: number,
  figures: readonly (FigureSide | undefined)[],
  random: () => number,
): Map<number, number> {
  const placed = new Map<number, number>();
  const hollows = decorated + free.filter(Boolean).length;
  const wanted = Math.max(0, pictureCount(hollows, random) - decorated);
  const candidates = shuffled(
    free.flatMap((side, bend) => (side && figures.some((figure) => fitsSide(figure, side)) ? [bend] : [])),
    random,
  );
  const bends = spread(candidates, wanted);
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

/** `wanted` of the candidate bends (in their order), none next to another while that is possible. */
function spread(candidates: readonly number[], wanted: number): number[] {
  // The first set (in the candidates' order) with every bend apart; a section has a handful of bends.
  const apart = (from: number, chosen: number[]): number[] | null => {
    if (chosen.length >= wanted) return chosen;
    for (let i = from; i < candidates.length; i++) {
      const bend = candidates[i]!;
      if (!chosen.every((other) => Math.abs(other - bend) >= 2)) continue;
      const found = apart(i + 1, [...chosen, bend]);
      if (found) return found;
    }
    return null;
  };
  const bends = apart(0, []) ?? [];
  if (bends.length >= wanted) return bends;
  for (const bend of candidates) {
    if (bends.length >= wanted) break;
    if (bends.every((other) => Math.abs(other - bend) >= 2)) bends.push(bend);
  }
  // Too few hollows apart from each other: take what is left.
  for (const bend of candidates) {
    if (bends.length >= wanted) break;
    if (!bends.includes(bend)) bends.push(bend);
  }
  return bends;
}

/** How many Rive figures a section the player has reached gets (fewer only when it has fewer free hollows). */
export const RIVE_PER_SECTION = 2;

/**
 * Which Rive figure stands in which bend: bend → figure index. RIVE_PER_SECTION of them in the free
 * hollows (`free`, as placeFigures), never two in neighbouring bends while the section has room to
 * keep them apart (3 bends: the bottom and the top one), each a different figure.
 */
export function placeRiveFigures(free: readonly FreeHollow[], figures: readonly (FigureSide | undefined)[], random: () => number): Map<number, number> {
  const placed = new Map<number, number>();
  if (figures.length === 0) return placed;
  const candidates = shuffled(
    free.flatMap((side, bend) => (side && figures.some((figure) => fitsSide(figure, side)) ? [bend] : [])),
    random,
  );
  const order = shuffled(
    Array.from({ length: figures.length }, (_, index) => index),
    random,
  );
  for (const bend of spread(candidates, RIVE_PER_SECTION)) {
    const fits = order.filter((index) => fitsSide(figures[index], free[bend]!));
    const used = new Set(placed.values());
    placed.set(bend, fits.find((index) => !used.has(index)) ?? fits[0]!);
  }
  return placed;
}
