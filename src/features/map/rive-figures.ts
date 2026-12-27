// =================================================================================================
// The Rive figures of the map: characters made in rive/ (each folder has its README), bundled with the
// app as assets/rive/<id>.riv, not uploaded like the other figures. They stand in the hollows of the S
// like any figure (figures.ts), but only in sections the player has reached: a locked section keeps its
// sky motifs. Plain data, so the tests read it without the files (rive-figure.tsx plays them).
// =================================================================================================

import type { MapDecoration } from "@/features/map/decorations";

export type RiveFigureId = "elephant" | "pawn-dream" | "thinker" | "scream" | "mona-lisa-map" | "pony-knight" | "starry-kitten";

/** Every artboard is 1254 × 1254. */
export const RIVE_ARTBOARD = 1254;

/**
 * crop: the part of the artboard the figure ever draws in (its idle, its story and its tap reaction;
 * none draws a ground line), in artboard pixels: the map's box is this part, the rest of the square is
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

/** The Mona Lisa's section: UUIDv5 of "section:mona-lisa". */
const MONA_LISA_SECTION = "d4a14a7f-3848-5bd2-bf73-cc1ebb540210";

/** The Starry Night's section: one of the two seed sections (supabase/seed.sql), the same id in the cloud. */
const STARRY_NIGHT_SECTION = "00000000-0000-4000-8000-000000000102";

export const RIVE_FIGURES: readonly RiveFigure[] = [
  {
    id: "elephant",
    crop: { x: 150, y: 90, width: 858, height: 900 },
    shape:
      "0000000000111000/0000000001111110/0000000001111111/0000000000111111/0000011111111111/0000111111111111/0111111111111111/1111111111111111/1111111111111111/1111111111111111/1111111111111110/1111111111111100/0111111111111000/0111111111110000/0111111111110000/0011111111110000",
    notIn: [],
  },
  {
    id: "pawn-dream",
    crop: { x: 192, y: 165, width: 858, height: 837 },
    shape:
      "0000000011111000/0000000011111000/0000000111111100/0000001111111100/0000001111111110/0010001111111110/1110011111111110/1111111111111111/1111111111111111/1111111111111111/1111111111111111/0111111111111110/1111101111111110/1111101111111100/1111111111111110/1111111110101110",
    notIn: [],
  },
  {
    id: "thinker",
    crop: { x: 174, y: 159, width: 900, height: 849 },
    shape:
      "0000000011100000/0000000011110000/0000111111100000/0001111111000000/0011111110000000/0111111110000000/0111111110000000/1111111110000000/1111111100000000/1111111100000000/1111111100110000/1111111100111110/1111111101111111/1111111111111111/1111111111111111/1111111111111111",
    notIn: [],
  },
  {
    id: "scream",
    crop: { x: 93, y: 174, width: 1059, height: 852 },
    shape:
      "0111111111000000/1111111111100000/1111111111100000/1111111111100000/1111111111100000/1111111111100000/1111111111011100/1111111111011100/1111111111001110/1111111111111110/1111111111111110/1111111111111111/1111111111111111/1111111111111111/1111111111111111/1111111111111110",
    notIn: [SCREAM_SECTION],
  },
  {
    // Wider than tall (4 : 3): the frame on the left, the reach and the board on the right.
    id: "mona-lisa-map",
    crop: { x: 141, y: 270, width: 975, height: 729 },
    shape:
      "1111111110000000/1111111110000000/1111111110000000/1111111110000000/1111111110000000/1111111111111100/1111111111111100/1111111111111100/1111111111111110/1111111111111110/1111111111111110/1111111110111111/1111111111111111/1111111111111111/1111111111111111/1111111111111110",
    notIn: [MONA_LISA_SECTION],
  },
  {
    // Wider than tall (8 : 5): the pony on the left, the knight on the right, nose to nose.
    id: "pony-knight",
    crop: { x: 46, y: 335, width: 1046, height: 650 },
    shape:
      "0000011100101000/0001111111111110/0001111111111110/0001111110111111/0001111110111111/0001111111111111/0001111111111111/0111111111111111/1111111111011111/1111111110111111/1111111000111111/1111111000111110/1111111000111110/1111111101111111/0111111101111111/0011111101111111",
    notIn: [],
  },
  {
    // Wider than tall (5 : 3): the painter on the left, the easel in the middle, the kitten on the right.
    id: "starry-kitten",
    crop: { x: 90, y: 299, width: 1109, height: 673 },
    shape:
      "0011000110000000/1111011111100000/1111011111100000/1111011111100000/1111111111111100/1111111111111100/1111111111111110/1111111111111110/1111111111111111/1111111111111111/1111111111111111/1111111111111111/1111011111111111/1111011111111111/1111011111111110/1111110111111110",
    notIn: [STARRY_NIGHT_SECTION],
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
