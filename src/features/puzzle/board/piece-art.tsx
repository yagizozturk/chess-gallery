import type { Color, PieceSymbol } from "chess.js";
import { Image, type ImageSource } from "expo-image";
import { memo } from "react";

// =================================================================================================
// The chess pieces: the artist's ivory and charcoal set, made board-sized by `npm run pieces:build`
// from assets/pieces/{ivory,charcoal}_chess. Each image is the whole square, the piece standing on
// the same line in every one, so it is drawn at the square's size and never moved.
// =================================================================================================

const PIECES: Record<Color, Record<PieceSymbol, ImageSource>> = {
  w: {
    k: require("../../../../assets/pieces/board/wk.png"),
    q: require("../../../../assets/pieces/board/wq.png"),
    r: require("../../../../assets/pieces/board/wr.png"),
    b: require("../../../../assets/pieces/board/wb.png"),
    n: require("../../../../assets/pieces/board/wn.png"),
    p: require("../../../../assets/pieces/board/wp.png"),
  },
  b: {
    k: require("../../../../assets/pieces/board/bk.png"),
    q: require("../../../../assets/pieces/board/bq.png"),
    r: require("../../../../assets/pieces/board/br.png"),
    b: require("../../../../assets/pieces/board/bb.png"),
    n: require("../../../../assets/pieces/board/bn.png"),
    p: require("../../../../assets/pieces/board/bp.png"),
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
