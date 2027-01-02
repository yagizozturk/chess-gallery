import type { FillLeg } from "@/features/titles/title-rules";

// The result screen's clock (specs/035-title-bar): every duration is here, in ms. One thing at a time:
// the painting, then the tube, then the three marks; after a level within the title, the road of the titles. A tap jumps to the end; with Reduce Motion the painting
// stands for its time and the end follows at once.

export const RESULT_TIMING = {
  /** The player's first piece with Reduce Motion: its words come after this long. */
  firstPieceMs: 1400,
  /** The painting alone, large, its new tile opening. Left out when no tile opened. */
  paintingMs: 2000,
  /** Within it: the cloth holds, then lifts (slowly at first) while the progress under the painting fills… */
  clothHoldMs: 200,
  clothLiftMs: 700,
  progressAtMs: 480,
  /** …and the new tile lights up as the cloth goes. */
  glowAtMs: 650,
  /** The tile's picture is not here yet (a slow connection): the progress waits for it this long at the most. */
  tileWaitMs: 1000,
  /** The painting is lifted away and the tube appears. */
  leaveMs: 400,
  /** The number counts and the paint moves. */
  fillMs: 1200,
  /** Within it: the paint runs a little past its mark and settles. */
  settleMs: 220,
  /** A level passed: the full tube shines, then empties, before the rest goes on. */
  shineMs: 260,
  drainMs: 240,
  /** No level is filled faster than this. */
  minLegMs: 260,
  /** The title and the empty marks. */
  wordsMs: 300,
  /** Each of the three marks fills, one after the other. */
  markMs: 320,
  /** All three full: the seal is stamped and the tube's frame turns gold. */
  sealMs: 260,
  /** A level within the title was passed: the end stands for a moment, then the tube draws back and the whole road shows. */
  roadHoldMs: 800,
  roadMs: 450,
  /** The player's mark waits on the old level, then climbs to the new one. */
  climbWaitMs: 250,
  climbMs: 650,
} as const;

/** How far past its mark the paint runs (a share of the tube). */
export const OVERSHOOT = 0.03;

/**
 * One move of the paint: to a level, in a time. shine: the tube is full there; drain: it empties. leg and at:
 * where the brush total stands when the move ends (a share of that leg's level, without the overshoot).
 */
export type FillMove = { to: number; ms: number; kind: "fill" | "settle" | "shine" | "drain"; leg: number; at: number };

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
      const full = { leg: index, at: 1 };
      moves.push({ to: 1, ms, kind: "fill", ...full }, { to: 1, ms: T.shineMs, kind: "shine", ...full }, { to: 0, ms: T.drainMs, kind: "drain", ...full });
      return;
    }
    const end = { leg: index, at: leg.to };
    if (leg.to > leg.from) {
      moves.push({ to: Math.min(1, leg.to + OVERSHOOT), ms, kind: "fill", ...end }, { to: leg.to, ms: T.settleMs, kind: "settle", ...end });
    } else if (leg.to < leg.from) {
      // A loss goes down calmly, all the way, without a bounce.
      moves.push({ to: leg.to, ms: T.fillMs, kind: "fill", ...end });
    }
  });
  return { moves, totalMs: Math.max(T.fillMs, moves.reduce((sum, move) => sum + move.ms, 0)) };
}
