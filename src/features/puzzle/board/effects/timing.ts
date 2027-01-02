import { SLIDE_MS } from "@/features/puzzle/board/slide";

// =================================================================================================
// The board effects' timeline (specs/019-board-effects), in ms, and how many small parts may move at
// once. Plain numbers: the puzzle player and the tests read them without the animation library.
// =================================================================================================

/** The other side's moves, and a piece the player taps to a square, land after their slide. */
export const LAND_AFTER_SLIDE_MS = SLIDE_MS;

// ---- A move (FR-004) ------------------------------------------------------------------------------
/** The trail lasts as long as the slide, and at least this long (a dropped piece does not slide). */
export const TRAIL_MIN_MS = 200;
export const COLUMN_MS = 480;
export const LAND_GLOW_MS = 560;

// ---- A capture (FR-005, FR-006) -----------------------------------------------------------------------
export const DEBRIS_MS = 700;
export const RING_MS = 520;
export const SHAKE_MS = 150;
/** How far the board shakes, in points (2–4). */
export const SHAKE_PX = 3;
export const STAR_MS = 620;
export const FLOAT_TEXT_MS = 1000;

// ---- Check (FR-007) -------------------------------------------------------------------------------
export const BEAM_MS = 760;
/** Three beats of the king's square; the badge stays as long. */
export const CHECK_MS = 1200;

// ---- Combo (FR-008) -------------------------------------------------------------------------------
export const COMBO_STEP_MS = 850;

// ---- Camera (FR-009) ------------------------------------------------------------------------------
export const CAMERA_IN_MS = 280;
export const CAMERA_HOLD_MS = 140;
export const CAMERA_OUT_MS = 480;
/** The closest an ordinary move brings the board. */
export const CAMERA_MAX_SCALE = 1.08;

// ---- Stage 2 ---------------------------------------------------------------------------------------
export const PIN_MS = 1500;
export const THREAT_MS = 1200;
export const MARK_MS = 800;
/** A wrong move is taken back after 800 ms (use-puzzle-player.ts); its "??" is whole until then and fades as the piece goes. */
export const WRONG_MARK_MS = 1150;
/** The solving move's scene (FR-014). */
export const BRILLIANT_MS = 1200;
/** Its camera: much closer than a move, leaning further, in, held, and back by the scene's end. */
export const BRILLIANT_SCALE = 1.2;
export const BRILLIANT_TILT = 8;
export const BRILLIANT_IN_MS = 300;
export const BRILLIANT_OUT_MS = 350;
/** Each of the game's texts in the mentor's bubble (specs/020-mentor-bubble): the solving move's three fill the celebration. */
export const BUBBLE_LINE_MS = 1100;
/** The opponent gives up: its reaction, then "gg" (FR-015). */
export const REACTION_MS = 1100;
export const GG_MS = 1000;
/** From the solving move's landing to the result screen. */
export const CELEBRATION_MS = BRILLIANT_MS + REACTION_MS + GG_MS;

// ---- Particles (FR-018) ------------------------------------------------------------------------------
/** Views of each pool: the trail's streak and sparks, a capture's debris, the star's rays, speed lines. */
export const PARTICLE_POOLS = { trail: 4, debris: 12, star: 6, speedLines: 8 } as const;
/** At most this many on screen at once. */
export const PARTICLE_BUDGET = 30;
/** Pins and threats one move shows at most (the most valuable first). */
export const MARK_POOLS = { pins: 2, threats: 3 } as const;

/** Debris of a capture by the value taken: pawn 8, knight and bishop 10, rook and queen 12 (FR-005). */
export function debrisCount(value: number): number {
  return value >= 5 ? 12 : value >= 3 ? 10 : 8;
}
