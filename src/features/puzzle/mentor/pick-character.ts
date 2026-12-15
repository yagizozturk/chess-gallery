// =================================================================================================
// Which character talks on a puzzle (specs/020-mentor-bubble): one of assets/char at random, not the
// same one twice in a row when there are others. Plain data, so the tests read it without the assets.
// =================================================================================================

/** Index of the character to show, or -1 when there is none. */
export function pickCharacterIndex(count: number, last: number | null, random: () => number = Math.random): number {
  if (count <= 0) return -1;
  if (count === 1) return 0;
  // One of the others: an index among count - 1, shifted past the last one.
  const others = last !== null && last >= 0 && last < count;
  const index = Math.min(count - (others ? 2 : 1), Math.floor(random() * (others ? count - 1 : count)));
  return others && index >= last ? index + 1 : index;
}
