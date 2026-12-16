// How the map glides to the step to play (the button at the bottom right): at a moderate, even pace, so
// a near step comes quickly and a far one does not race past. Plain numbers, read by the tests.

/** Points per millisecond. */
export const GLIDE_SPEED = 2.5;
export const MIN_GLIDE_MS = 450;
export const MAX_GLIDE_MS = 1500;

/** How long a glide over this distance (in points, either way) takes. */
export function glideDuration(distance: number): number {
  return Math.round(Math.min(MAX_GLIDE_MS, Math.max(MIN_GLIDE_MS, Math.abs(distance) / GLIDE_SPEED)));
}
