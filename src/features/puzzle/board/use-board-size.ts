import { useWindowDimensions } from "react-native";

import { spacing } from "@/theme";

const MAX_CONTENT_WIDTH = 520;

/**
 * Board side: screen width minus padding, a multiple of 8 so squares fall on whole points
 * (from ChessVolt mobile). maxHeight shrinks it on short screens.
 */
export function useBoardSize({ horizontalPadding = spacing.lg, maxHeight }: { horizontalPadding?: number; maxHeight?: number } = {}) {
  const { width } = useWindowDimensions();
  const available = Math.min(width, MAX_CONTENT_WIDTH) - horizontalPadding * 2;
  const limited = maxHeight ? Math.min(available, maxHeight) : available;
  return Math.max(8, Math.floor(limited / 8) * 8);
}
