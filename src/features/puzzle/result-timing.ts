import type { FillLeg } from "@/features/titles/title-rules";

// The result screen's clock (specs/035-title-bar): every duration is here, in ms. One thing at a time:
// the painting, then the tube, then the words. A tap jumps to the end; Reduce Motion starts there.

export const RESULT_TIMING = {
  /** The painting alone, large, its new tile opening. Left out when no tile opened. */
  paintingMs: 1000,
  /** Within it: the cloth holds, then lifts. */
  clothHoldMs: 200,
  clothLiftMs: 700,
  /** The painting shrinks under the title and the tube appears. */
  shrinkMs: 400,
  /** The number counts and the paint moves. */
  fillMs: 1200,
  /** Within it: the paint runs a little past its mark and settles. */
  settleMs: 220,
  /** A level passed: the full tube shines, then empties, before the rest goes on. */
  shineMs: 260,
  drainMs: 240,
  /** No level is filled faster than this. */
  minLegMs: 260,
  /** The title, what is left to the next level, the time and accuracy. */
  wordsMs: 400,
} as const;

/** How far past its mark the paint runs (a share of the tube). */
export const OVERSHOOT = 0.03;

/** One move of the paint: to a level, in a time. shine: the tube is full there; drain: it empties. */
export type FillMove = { to: number; ms: number; kind: "fill" | "settle" | "shine" | "drain" };

/**
 * The paint's moves for the legs of a result (fillLegs), and how long they take in all. A single level
 * takes fillMs; more share it by how far they go, with the shine and the emptying of each level passed on top.
 */
export function fillPlan(legs: FillLeg[]): { moves: FillMove[]; totalMs: number } {
  const T = RESULT_TIMING;
  const distance = legs.reduce((sum, leg) => sum + Math.abs(leg.to - leg.from), 0);
  const room = T.fillMs - T.settleMs;
  const moves: FillMove[] = [];
  legs.forEach((leg, index) => {
    const last = index === legs.length - 1;
    const length = Math.abs(leg.to - leg.from);
    const share = distance > 0 ? length / distance : 1;
    const ms = length === 0 ? 0 : Math.max(legs.length > 1 ? T.minLegMs : 0, Math.round(room * share));
    if (!last) {
      moves.push({ to: 1, ms, kind: "fill" }, { to: 1, ms: T.shineMs, kind: "shine" }, { to: 0, ms: T.drainMs, kind: "drain" });
      return;
    }
    if (leg.to > leg.from) {
      moves.push({ to: Math.min(1, leg.to + OVERSHOOT), ms, kind: "fill" }, { to: leg.to, ms: T.settleMs, kind: "settle" });
    } else if (leg.to < leg.from) {
      // A loss goes down calmly, all the way, without a bounce.
      moves.push({ to: leg.to, ms: T.fillMs, kind: "fill" });
    }
  });
  return { moves, totalMs: Math.max(T.fillMs, moves.reduce((sum, move) => sum + move.ms, 0)) };
}
