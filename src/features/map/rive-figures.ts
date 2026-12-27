// =================================================================================================
// The Rive figures of the map: characters made in rive/ (each folder has its README), bundled with the
// app as assets/rive/<id>.riv, not uploaded like the other figures. They stand in the hollows of the S
// like any figure (figures.ts), but only in sections the player has reached: a locked section keeps its
// sky motifs. Plain data, so the tests read it without the files (rive-figure.tsx plays them).
// =================================================================================================

import type { MapDecoration } from "@/features/map/decorations";

export type RiveFigureId = "elephant" | "pawn-dream" | "thinker" | "scream";

/** Every artboard is 1254 × 1254. */
export const RIVE_ARTBOARD = 1254;

/**
 * crop: the part of the artboard the figure ever draws in (its idle, its story and its tap reaction,
 * the ground line included), in artboard pixels: the map's box is this part, the rest of the square is
 * empty. shape: the silhouette of that part (figure-shape.ts), all its frames together, so nothing it
 * does reaches past the wall wiped around it. Both measured on the frames `rive <dir> --commands`
 * renders (2026-12-27); measure again when a file's drawing or motion changes.
 * notIn: sections it never stands in, it looks like their painting.
 */
export type RiveFigure = {
  id: RiveFigureId;
  crop: { x: number; y: number; width: number; height: number };
  shape: string;
  notIn: readonly string[];
};

/** The Scream's section: UUIDv5 of "section:the-scream" (scripts/sync-paintings.ts). */
const SCREAM_SECTION = "413d06cd-45e2-5b63-97bf-469553cdfba5";

export const RIVE_FIGURES: readonly RiveFigure[] = [
  {
    id: "elephant",
    crop: { x: 150, y: 90, width: 939, height: 921 },
    shape:
      "0000000001110000/0000000001111000/0000000011111100/0000000001111110/0000111111111110/0000111111111110/0111111111111110/1111111111111110/1111111111111110/1111111111111110/1111111111111100/1111111111111000/0111111111110000/1111111111100000/0111111111100000/1111111111111111",
    notIn: [],
  },
  {
    id: "pawn-dream",
    crop: { x: 174, y: 165, width: 906, height: 855 },
    shape:
      "0000000011110000/0000000011110000/0000000111111000/0000001111111100/0000001111111100/0010011111111110/1110011111111110/1111111111111111/1111111111111111/1111111111111110/1111111111111110/0111111111111110/0111111111111100/0111111111111100/0111111111111110/1111111111111111",
    notIn: [],
  },
  {
    id: "thinker",
    crop: { x: 147, y: 159, width: 960, height: 867 },
    shape:
      "0000000011000000/0000000011100000/0000111111100000/0001111111000000/0011111110000000/0011111110000000/0111111110000000/0111111110000000/0111111100000000/1111111100000000/1111111100110000/1111111100111100/1111111101111111/1111111111111111/1111111111111110/1111111111111111",
    notIn: [],
  },
  {
    id: "scream",
    crop: { x: 93, y: 174, width: 1062, height: 861 },
    shape:
      "0111111111000000/1111111111100000/1111111111100000/1111111111100000/1111111111100000/1111111111100000/1111111111011100/1111111111011100/1111111111001110/1111111111111110/1111111111111110/1111111111111111/1111111111111111/1111111111111111/1111111111111111/1111111111111111",
    notIn: [SCREAM_SECTION],
  },
];

/** The Rive figures as figure decorations, for either side of the screen. */
export function riveFigureDecorations(figures: readonly RiveFigure[] = RIVE_FIGURES): MapDecoration[] {
  return figures.map((figure) => ({
    type: "rive",
    uri: `rive:${figure.id}`,
    rive: figure.id,
    figure: true,
    side: "any",
    aspect: figure.crop.height / figure.crop.width,
    shape: figure.shape,
    notIn: figure.notIn,
  }));
}
