import { memo, useLayoutEffect, useRef } from "react";
import { StyleSheet } from "react-native";
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";

import type { BoardPiece } from "@/features/puzzle/board/board-rules";
import type { Cell } from "@/features/puzzle/board/geometry";
import { PieceArt } from "@/features/puzzle/board/piece-art";
import type { BoardDrag } from "@/features/puzzle/board/use-board-gestures";

/** How long a piece takes to slide to another square. */
export const SLIDE_MS = 220;

type PieceViewProps = Pick<BoardPiece, "square" | "type" | "color"> &
  Cell & {
    squareSize: number;
    /** A change of square is animated; otherwise the piece is simply there. */
    slide: boolean;
    /** Follows the finger when a drag starts on its square. */
    draggable: boolean;
    drag: BoardDrag;
  };

/** One piece: on its square, sliding to a new one, or under the finger. */
export const PieceView = memo(function PieceView({
  square,
  type,
  color,
  column,
  row,
  squareSize,
  slide,
  draggable,
  drag,
}: PieceViewProps) {
  const left = column * squareSize;
  const top = row * squareSize;
  const x = useSharedValue(left);
  const y = useSharedValue(top);
  const shownSquare = useRef(square);

  useLayoutEffect(() => {
    // Flipping or resizing the board is not a move: no slide.
    const animate = slide && shownSquare.current !== square;
    shownSquare.current = square;
    const config = { duration: SLIDE_MS, easing: Easing.inOut(Easing.quad) };
    x.set(animate ? withTiming(left, config) : left);
    y.set(animate ? withTiming(top, config) : top);
  }, [left, slide, square, top, x, y]);

  const cell = column + 8 * row;
  const { cell: dragCell, x: dragX, y: dragY, scale: dragScale } = drag;

  const style = useAnimatedStyle(() => {
    if (draggable && dragCell.get() === cell) {
      return {
        zIndex: 3,
        transform: [
          { translateX: dragX.get() - squareSize / 2 },
          { translateY: dragY.get() - squareSize / 2 },
          { scale: dragScale.get() },
        ],
      };
    }
    const moving = x.get() !== left || y.get() !== top;
    return { zIndex: moving ? 2 : 1, transform: [{ translateX: x.get() }, { translateY: y.get() }, { scale: 1 }] };
  });

  return (
    <Animated.View style={[styles.piece, { width: squareSize, height: squareSize }, style]}>
      <PieceArt type={type} color={color} size={squareSize} />
    </Animated.View>
  );
});

const styles = StyleSheet.create({
  piece: { position: "absolute", left: 0, top: 0 },
});
