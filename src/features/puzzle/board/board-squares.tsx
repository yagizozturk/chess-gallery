import type { Square } from "chess.js";
import { memo } from "react";
import { StyleSheet, Text, View } from "react-native";

import type { LegalTarget } from "@/features/puzzle/board/board-rules";
import { edgeLabels, type Orientation, squareToCell } from "@/features/puzzle/board/geometry";
import { useBoardTheme } from "@/features/settings/board-theme-setting";
import { boardColors } from "@/theme";

const INDEXES = [0, 1, 2, 3, 4, 5, 6, 7];

/** The 8x8 grid, in the colours picked on the Profile. The top left square is light from either side. */
export const BoardSquares = memo(function BoardSquares() {
  const theme = useBoardTheme();
  const light = { backgroundColor: theme.light };
  const dark = { backgroundColor: theme.dark };
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      {INDEXES.map((row) => (
        <View key={row} style={styles.row}>
          {INDEXES.map((column) => (
            <View key={column} style={[styles.square, (row + column) % 2 === 0 ? light : dark]} />
          ))}
        </View>
      ))}
    </View>
  );
});

/** a–h along the bottom, 1–8 down the left side, small and faint in the corners of the edge squares. */
export const BoardCoordinates = memo(function BoardCoordinates({ squareSize, orientation }: LayerProps) {
  const { files, ranks } = edgeLabels(orientation);
  const theme = useBoardTheme();
  const size = { fontSize: squareSize * 0.23, lineHeight: squareSize * 0.28 };
  const onLight = { color: theme.coordinateOnLight };
  const onDark = { color: theme.coordinateOnDark };
  // The bottom left square is dark, the top left one light.
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {files.map((file, column) => (
        <Text
          key={file}
          allowFontScaling={false}
          style={[
            styles.coordinate,
            size,
            column % 2 === 0 ? onDark : onLight,
            { right: (7 - column) * squareSize + 2, bottom: 1 },
          ]}
        >
          {file}
        </Text>
      ))}
      {ranks.map((rank, row) => (
        <Text
          key={rank}
          allowFontScaling={false}
          style={[styles.coordinate, size, row % 2 === 0 ? onLight : onDark, { left: 2, top: row * squareSize + 1 }]}
        >
          {rank}
        </Text>
      ))}
    </View>
  );
});

export type SquareTint = { key: string; square: Square; color: string };

type LayerProps = { squareSize: number; orientation: Orientation };

/** Coloured squares, drawn in order over the grid and under the pieces. */
export function SquareTints({ tints, squareSize, orientation }: LayerProps & { tints: SquareTint[] }) {
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      {tints.map(({ key, square, color }) => (
        <View key={key} style={[cellStyle(square, squareSize, orientation), { backgroundColor: color }]} />
      ))}
    </View>
  );
}

/** Where the selected piece can go: a dot, or a ring around a piece it can take. */
export function LegalTargets({ targets, squareSize, orientation }: LayerProps & { targets: LegalTarget[] }) {
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      {targets.map(({ square, capture }) => {
        const size = squareSize * (capture ? 0.94 : 0.3);
        return (
          <View key={square} style={[cellStyle(square, squareSize, orientation), styles.center]}>
            <View
              style={[
                { width: size, height: size, borderRadius: size / 2 },
                capture ? { borderWidth: squareSize * 0.08, borderColor: boardColors.legalTarget } : styles.dot,
              ]}
            />
          </View>
        );
      })}
    </View>
  );
}

function cellStyle(square: Square, squareSize: number, orientation: Orientation) {
  const { column, row } = squareToCell(square, orientation);
  return { position: "absolute", left: column * squareSize, top: row * squareSize, width: squareSize, height: squareSize } as const;
}

const styles = StyleSheet.create({
  row: { flex: 1, flexDirection: "row" },
  square: { flex: 1 },
  center: { alignItems: "center", justifyContent: "center" },
  coordinate: { position: "absolute", fontWeight: "600" },
  dot: { backgroundColor: boardColors.legalTarget },
});
