import { Image as RNImage } from "react-native";

import { pickCharacterIndex } from "@/features/puzzle/mentor/pick-character";

// =================================================================================================
// The characters over the board (specs/020-mentor-bubble): every PNG in assets/char, found by the
// bundler, so a new character only needs its file there. All are drawn on the same canvas: 500 wide,
// the figure in the middle (x 100–400), its body ending about 88% down, its hands resting below that.
// =================================================================================================

export type Character = { name: string; source: number; width: number; height: number };

const files = require.context("../../../../assets/char", false, /\.png$/);

export const CHARACTERS: readonly Character[] = files
  .keys()
  .sort()
  .map((key) => {
    const source = files(key) as number;
    // The canvas' usual shape, should the bundler not know the file's size.
    const size = RNImage.resolveAssetSource(source);
    return {
      name: key.replace(/^\.\//, "").replace(/\.png$/, ""),
      source,
      width: size?.width || 500,
      height: size?.height || 470,
    };
  });

let last: number | null = null;

/** A character for a new puzzle: at random, not the last one again. */
export function nextCharacter(): Character | null {
  const index = pickCharacterIndex(CHARACTERS.length, last);
  if (index < 0) return null;
  last = index;
  return CHARACTERS[index] ?? null;
}
