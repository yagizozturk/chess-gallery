import { memo, useLayoutEffect, useRef } from "react";
import { StyleSheet } from "react-native";
import Animated, { Easing, useAnimatedStyle, useSharedValue, withSequence, withTiming } from "react-native-reanimated";

import type { BoardPiece } from "@/features/puzzle/board/board-rules";
import type { Cell } from "@/features/puzzle/board/geometry";
import { PieceArt } from "@/features/puzzle/board/piece-art";
import { SLIDE_MS } from "@/features/puzzle/board/slide";
import type { BoardDrag } from "@/features/puzzle/board/use-board-gestures";

type PieceViewProps = Pick<BoardPiece, "square" | "type" | "color"> &
  Cell & {
    squareSize: number;
    /** A change of square is animated; otherwise the piece is simply there. */
    slide: boolean;
    /** It leaps to its new square in an arc (the lessons' knight); one dropped there bounces once. */
    leap?: boolean;
    /** Follows the finger when a drag starts on its square. */
    draggable: boolean;
    drag: BoardDrag;
  };

/** How high a leap goes, in squares, and how much larger the piece looks at its top. */
const LEAP_HEIGHT = 0.7;
const LEAP_GROWTH = 0.28;

/** One piece: on its square, sliding to a new one, or under the finger. */
export const PieceView = memo(function PieceView({
  square,
  type,
  color,
  column,
  row,
  squareSize,
  slide,
  leap = false,
  draggable,
  drag,
}: PieceViewProps) {
  const left = column * squareSize;
  const top = row * squareSize;
  const x = useSharedValue(left);
  const y = useSharedValue(top);
  /** 0 on the board, 1 at the top of a leap. */
  const lift = useSharedValue(0);
  const shownSquare = useRef(square);

  useLayoutEffect(() => {
    // Flipping or resizing the board is not a move: no slide.
    const moved = shownSquare.current !== square;
    const animate = slide && moved;
    shownSquare.current = square;
    const config = { duration: SLIDE_MS, easing: Easing.inOut(Easing.quad) };
    x.set(animate ? withTiming(left, config) : left);
    y.set(animate ? withTiming(top, config) : top);
    if (leap && moved) {
      const half = SLIDE_MS / 2;
      lift.set(withSequence(withTiming(1, { duration: half, easing: Easing.out(Easing.quad) }), withTiming(0, { duration: half, easing: Easing.in(Easing.quad) })));
    }
  }, [leap, left, lift, slide, square, top, x, y]);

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
    const up = lift.get();
    const moving = x.get() !== left || y.get() !== top || up > 0;
    return {
      zIndex: moving ? 2 : 1,
      transform: [{ translateX: x.get() }, { translateY: y.get() - up * LEAP_HEIGHT * squareSize }, { scale: 1 + up * LEAP_GROWTH }],
    };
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
