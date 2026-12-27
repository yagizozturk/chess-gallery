import type { Square } from "chess.js";
import { forwardRef, type ReactNode } from "react";
import { Pressable, StyleSheet, View } from "react-native";

import { type BoardMark, GalleryBoard, type GalleryBoardHandle } from "@/features/puzzle/board/gallery-board";
import { type Orientation, squareAt, squareToCell } from "@/features/puzzle/board/geometry";
import { BOARD_RADIUS } from "@/features/bonus/games/parts";
import { useCoordinatesShown } from "@/features/settings/coordinates-setting";

type SquareBoardProps = {
  fen: string;
  orientation: Orientation;
  size: number;
  marks: BoardMark[];
  overlay?: ReactNode;
  enabled: boolean;
  onSquare: (square: Square) => void;
};

/** The board with its squares to tap in place of moves: no piece can be picked up (specs/034-bonus-games). */
export const SquareBoard = forwardRef<GalleryBoardHandle, SquareBoardProps>(({ fen, orientation, size, marks, overlay, enabled, onSquare }, ref) => {
  const coordinates = useCoordinatesShown();
  return (
    <View style={{ width: size, height: size }}>
      <GalleryBoard
        ref={ref}
        fen={fen}
        orientation={orientation}
        size={size}
        interactive={false}
        marks={marks}
        coordinates={coordinates}
        cornerRadius={BOARD_RADIUS}
        overlay={overlay}
      />
      <Pressable
        testID="square-board"
        style={StyleSheet.absoluteFill}
        disabled={!enabled}
        onPress={(event) => onSquare(squareAt(event.nativeEvent.locationX, event.nativeEvent.locationY, size, orientation))}
      />
    </View>
  );
});
SquareBoard.displayName = "SquareBoard";

/** Something drawn in the middle of a square, for the board's overlay. */
export function OnSquare({ square, orientation, squareSize, children }: { square: Square; orientation: Orientation; squareSize: number; children: ReactNode }) {
  const { column, row } = squareToCell(square, orientation);
  return (
    <View pointerEvents="none" style={[styles.square, { left: column * squareSize, top: row * squareSize, width: squareSize, height: squareSize }]}>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  square: { position: "absolute", alignItems: "center", justifyContent: "center" },
});
