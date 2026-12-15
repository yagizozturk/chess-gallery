import type { Color, PieceSymbol } from "chess.js";
import { Image, type ImageSource } from "expo-image";
import { memo } from "react";

// =================================================================================================
// The chess pieces: the "cases-2d" set in assets/pieces/cases-2d, {w|b}{k|q|r|b|n|p}.png, 150 px square.
// Each image is the whole square, the piece standing on the same line in every one, so it is drawn
// at the square's size and never moved.
// =================================================================================================

const PIECES: Record<Color, Record<PieceSymbol, ImageSource>> = {
  w: {
    k: require("../../../../assets/pieces/cases-2d/wk.png"),
    q: require("../../../../assets/pieces/cases-2d/wq.png"),
    r: require("../../../../assets/pieces/cases-2d/wr.png"),
    b: require("../../../../assets/pieces/cases-2d/wb.png"),
    n: require("../../../../assets/pieces/cases-2d/wn.png"),
    p: require("../../../../assets/pieces/cases-2d/wp.png"),
  },
  b: {
    k: require("../../../../assets/pieces/cases-2d/bk.png"),
    q: require("../../../../assets/pieces/cases-2d/bq.png"),
    r: require("../../../../assets/pieces/cases-2d/br.png"),
    b: require("../../../../assets/pieces/cases-2d/bb.png"),
    n: require("../../../../assets/pieces/cases-2d/bn.png"),
    p: require("../../../../assets/pieces/cases-2d/bp.png"),
  },
};

export const PieceArt = memo(function PieceArt({ type, color, size }: { type: PieceSymbol; color: Color; size: number }) {
  return (
    <Image
      source={PIECES[color][type]}
      style={{ width: size, height: size }}
      contentFit="contain"
      transition={null}
      pointerEvents="none"
      accessibilityIgnoresInvertColors
    />
  );
});
