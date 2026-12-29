/** Sections shorter than this get one wheel, the others two. */
const TWO_WHEELS_FROM = 12;

/**
 * The steps a section's wheels stand after, evenly spread along the route (specs/036-bonus-games):
 * 9 steps → 5; 12 → 4 and 8; 16 → 5 and 11. Used by the script that puts the wheels on the map.
 */
export function wheelPlaces(steps: number): number[] {
  if (steps < 2) return [];
  const count = steps < TWO_WHEELS_FROM ? 1 : 2;
  return Array.from({ length: count }, (_, i) => Math.round((steps * (i + 1)) / (count + 1)));
}
