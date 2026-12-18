import type { Color, PieceSymbol } from "chess.js";
import { Image } from "expo-image";
import { memo } from "react";

import type { PieceImages } from "@/features/puzzle/board/piece-sets";
import { usePieceSet } from "@/features/settings/piece-set-setting";

type PieceArtProps = {
  type: PieceSymbol;
  color: Color;
  size: number;
  /** Draws this set's piece instead of the one picked on the Profile (the piece set screen's previews). */
  images?: PieceImages;
};

/** One chess piece from the set picked on the Profile (piece-sets.ts), drawn at the square's size. */
export const PieceArt = memo(function PieceArt({ type, color, size, images }: PieceArtProps) {
  const picked = usePieceSet();
  return (
    <Image
      source={(images ?? picked.images)[color][type]}
      style={{ width: size, height: size }}
      contentFit="contain"
      transition={null}
      pointerEvents="none"
      accessibilityIgnoresInvertColors
    />
  );
});
