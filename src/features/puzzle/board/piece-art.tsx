import type { Color, PieceSymbol } from "chess.js";
import { memo } from "react";
import Svg, { G, Path } from "react-native-svg";

import { boardColors } from "@/theme";

// =================================================================================================
// The chess pieces as vectors, in the theme's ivory and ink.
// Shapes: the standard Wikimedia set by Colin M.L. Burnett ("Cburnett"), used under its BSD 3-clause
// licence (also GFDL / GPL): https://commons.wikimedia.org/wiki/Category:SVG_chess_pieces/Standard
// Copyright (c) Colin M.L. Burnett. The notice has to appear in the app's licences screen.
// =================================================================================================

type Shape = {
  /** Filled with the piece colour, outlined. */
  body: string[];
  /** Lines inside the piece, for each colour (a black piece needs light ones, set in a little). */
  lines: Record<Color, string[]>;
  /** Small solid details (the knight's eye and nostril). */
  dots?: { d: string; transform?: string }[];
  /** Solid light shape on the black piece only. */
  blackShine?: string;
};

const ROOK_TOP = "M11 14V9h4v2h5V9h5v2h5V9h4v5";

const SHAPES: Record<PieceSymbol, Shape> = {
  p: {
    body: [
      "m22.5 9c-2.21 0-4 1.79-4 4 0 .89.29 1.71.78 2.38C17.33 16.5 16 18.59 16 21c0 2.03.94 3.84 2.41 5.03C15.41 27.09 11 31.58 11 39.5H34C34 31.58 29.59 27.09 26.59 26.03 28.06 24.84 29 23.03 29 21 29 18.59 27.67 16.5 25.72 15.38 26.21 14.71 26.5 13.89 26.5 13c0-2.21-1.79-4-4-4z",
    ],
    lines: { w: [], b: [] },
  },
  r: {
    body: ["M9 39H36V36H9z", "M12 36V32H33V36z", `${ROOK_TOP}L31 17H14z`, "M31 17V29.5H14V17z", "M31 29.5 32.5 32H12.5L14 29.5z"],
    lines: { w: ["M11 14H34"], b: ["M12 35.5H33", "M13 31.5H32", "M14 29.5H31", "M14 16.5H31", "M11 14H34"] },
  },
  n: {
    body: [
      "M22 10C32.5 11 38.5 18 38 39H15C15 30 25 32.5 23 18",
      "M24 18C24.38 20.91 18.45 25.37 16 27 13 29 13.18 31.34 11 31 9.958 30.06 12.41 27.96 11 28 10 28 11.19 29.23 10 30 9 30 5.997 31 6 26 6 24 12 14 12 14 12 14 13.89 12.1 14 10.5 13.27 9.506 13.5 8.5 13.5 7.5 14.5 6.5 16.5 10 16.5 10H18.5C18.5 10 19.28 8.008 21 7 22 7 22 10 22 10",
    ],
    lines: { w: [], b: [] },
    dots: [
      { d: "M9.5 25.5A.5.5 0 1 1 8.5 25.5.5.5 0 1 1 9.5 25.5z" },
      { d: "M15 15.5A.5 1.5 0 1 1 14 15.5 .5 1.5 0 1 1 15 15.5z", transform: "matrix(0.866 0.5 -0.5 0.866 9.693 -5.173)" },
    ],
    blackShine:
      "M24.55 10.4 24.1 11.85 24.6 12C27.75 13 30.25 14.49 32.5 18.75 34.75 23.01 35.75 29.06 35.25 39L35.2 39.5H37.45L37.5 39C38 28.94 36.62 22.15 34.25 17.66 31.88 13.17 28.46 11.02 25.06 10.5z",
  },
  b: {
    body: [
      "M9 36C12.39 35.03 19.11 36.43 22.5 34 25.89 36.43 32.61 35.03 36 36 36 36 37.65 36.54 39 38 38.32 38.97 37.35 38.99 36 38.5 32.61 37.53 25.89 38.96 22.5 37.5 19.11 38.96 12.39 37.53 9 38.5 7.65 38.99 6.68 38.97 6 38 7.35 36.54 9 36 9 36z",
      "M15 32C17.5 34.5 27.5 34.5 30 32 30.5 30.5 30 30 30 30 30 27.5 27.5 26 27.5 26 33 24.5 33.5 14.5 22.5 10.5 11.5 14.5 12 24.5 17.5 26 17.5 26 15 27.5 15 30 15 30 14.5 30.5 15 32z",
      "M25 8A2.5 2.5 0 1 1 20 8 2.5 2.5 0 1 1 25 8z",
    ],
    lines: {
      w: ["M17.5 26H27.5M15 30H30M22.5 15.5V20.5M20 18H25"],
      b: ["M17.5 26H27.5M15 30H30M22.5 15.5V20.5M20 18H25"],
    },
  },
  q: {
    body: [
      "M9 26C17.5 24.5 30 24.5 36 26L38.5 13.5 31 25 30.7 10.9 25.5 24.5 22.5 10 19.5 24.5 14.3 10.9 14 25 6.5 13.5z",
      "M9 26C9 28 10.5 28 11.5 30 12.5 31.5 12.5 31 12 33.5 10.5 34.5 11 36 11 36 9.5 37.5 11 38.5 11 38.5 17.5 39.5 27.5 39.5 34 38.5 34 38.5 35.5 37.5 34 36 34 36 34.5 34.5 33 33.5 32.5 31 32.5 31.5 33.5 30 34.5 28 36 28 36 26 27.5 24.5 17.5 24.5 9 26z",
      "M4 12a2 2 0 1 0 4 0a2 2 0 1 0-4 0z",
      "M12 9a2 2 0 1 0 4 0a2 2 0 1 0-4 0z",
      "M20.5 8a2 2 0 1 0 4 0a2 2 0 1 0-4 0z",
      "M29 9a2 2 0 1 0 4 0a2 2 0 1 0-4 0z",
      "M37 12a2 2 0 1 0 4 0a2 2 0 1 0-4 0z",
    ],
    lines: {
      w: ["M11.5 30C15 29 30 29 33.5 30", "M12 33.5C18 32.5 27 32.5 33 33.5"],
      b: ["M11 29A35 35 1 0 1 34 29", "M12.5 31.5H32.5", "M11.5 34.5A35 35 1 0 0 33.5 34.5", "M10.5 37.5A35 35 1 0 0 34.5 37.5"],
    },
  },
  k: {
    body: [
      "M22.5 11.63V6M20 8H25",
      "M22.5 25C22.5 25 27 17.5 25.5 14.5 25.5 14.5 24.5 12 22.5 12 20.5 12 19.5 14.5 19.5 14.5 18 17.5 22.5 25 22.5 25",
      "M12.5 37C18 40.5 27 40.5 32.5 37V30C32.5 30 41.5 25.5 38.5 19.5 34.5 13 25 16 22.5 23.5V27 23.5C20 16 10.5 13 6.5 19.5 3.5 25.5 12.5 30 12.5 30z",
    ],
    lines: {
      w: ["M12.5 30C18 27 27 27 32.5 30M12.5 33.5C18 30.5 27 30.5 32.5 33.5M12.5 37C18 34 27 34 32.5 37"],
      b: [
        "M32 29.5C32 29.5 40.5 25.5 38.03 19.85 34.15 14 25 18 22.5 24.5V26.6 24.5C20 18 10.85 14 6.97 19.85 4.5 25.5 13 29.5 13 29.5",
        "M12.5 30C18 27 27 27 32.5 30M12.5 33.5C18 30.5 27 30.5 32.5 33.5M12.5 37C18 34 27 34 32.5 37",
      ],
    },
  },
};

const PALETTE = {
  w: { fill: boardColors.whitePiece, outline: boardColors.whitePieceLine, detail: boardColors.whitePieceLine },
  b: { fill: boardColors.blackPiece, outline: boardColors.blackPieceLine, detail: boardColors.blackPieceDetail },
} as const;

export const PieceArt = memo(function PieceArt({ type, color, size }: { type: PieceSymbol; color: Color; size: number }) {
  const shape = SHAPES[type];
  const { fill, outline, detail } = PALETTE[color];
  return (
    <Svg width={size} height={size} viewBox="0 0 45 45" pointerEvents="none">
      <G stroke={outline} strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round">
        {shape.body.map((d) => (
          <Path key={d} d={d} fill={fill} />
        ))}
      </G>
      <G stroke={detail} strokeWidth={color === "w" ? 1.5 : 1.1} strokeLinecap="round" strokeLinejoin="round" fill="none">
        {shape.lines[color].map((d) => (
          <Path key={d} d={d} />
        ))}
        {shape.dots?.map(({ d, transform }) => (
          <Path key={d} d={d} fill={detail} {...(transform ? { transform } : {})} />
        ))}
      </G>
      {color === "b" && shape.blackShine ? <Path d={shape.blackShine} fill={detail} /> : null}
    </Svg>
  );
});
