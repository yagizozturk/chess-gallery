import type { Color, PieceSymbol } from "chess.js";
import { Image, type ImageSource } from "expo-image";
import { memo } from "react";

// =================================================================================================
// The chess pieces: the "cases" set in assets/pieces/cases, {w|b}{k|q|r|b|n|p}.png, 150 px square.
// Each image is the whole square, the piece standing on the same line in every one, so it is drawn
// at the square's size and never moved.
// =================================================================================================

const PIECES: Record<Color, Record<PieceSymbol, ImageSource>> = {
  w: {
    k: require("../../../../assets/pieces/cases/wk.png"),
    q: require("../../../../assets/pieces/cases/wq.png"),
    r: require("../../../../assets/pieces/cases/wr.png"),
    b: require("../../../../assets/pieces/cases/wb.png"),
    n: require("../../../../assets/pieces/cases/wn.png"),
    p: require("../../../../assets/pieces/cases/wp.png"),
  },
  b: {
    k: require("../../../../assets/pieces/cases/bk.png"),
    q: require("../../../../assets/pieces/cases/bq.png"),
    r: require("../../../../assets/pieces/cases/br.png"),
    b: require("../../../../assets/pieces/cases/bb.png"),
    n: require("../../../../assets/pieces/cases/bn.png"),
    p: require("../../../../assets/pieces/cases/bp.png"),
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
