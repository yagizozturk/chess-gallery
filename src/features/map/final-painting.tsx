import { useTranslation } from "react-i18next";
import { Pressable, StyleSheet, View } from "react-native";
import Svg, { Path } from "react-native-svg";

import type { JourneySection } from "@/api/types";
import { fitPainting } from "@/features/map/layout";
import { FINAL_CANVAS } from "@/features/map/map-rows";
import { TileMosaic } from "@/features/map/tile-mosaic";
import { darkMapColors } from "@/theme";

const EDGE = 5;
const PIECE = 30;

/** Outer size of the framed painting of a section on the final step. */
export function finalPaintingSize(section: JourneySection): { width: number; height: number } {
  const box = fitPainting(section.painting, FINAL_CANVAS.maxWidth, FINAL_CANVAS.maxHeight);
  return { width: box.width + 2 * FINAL_CANVAS.frame, height: box.height + 2 * FINAL_CANVAS.frame };
}

type FinalPaintingProps = {
  section: JourneySection;
  onPress: () => void;
  onUrlExpired: () => void;
};

/**
 * The final step: the section's painting in a cream frame, as far as it is open, with a puzzle piece on
 * its corner. Closed tiles stay covered until the painting is guessed or every tile is open.
 */
export function FinalPainting({ section, onPress, onUrlExpired }: FinalPaintingProps) {
  const { t } = useTranslation();
  const box = fitPainting(section.painting, FINAL_CANVAS.maxWidth, FINAL_CANVAS.maxHeight);

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="imagebutton"
      accessibilityLabel={`${t("section.finalReveal")}, ${t("map.enlarge")}`}
      style={({ pressed }) => pressed && styles.pressed}
    >
      <View style={[styles.shadow, { width: box.width + 2 * FINAL_CANVAS.frame, height: box.height + 2 * FINAL_CANVAS.frame }]} />
      <View style={styles.frame}>
        <View style={styles.canvas}>
          <TileMosaic
            rows={section.grid_rows}
            cols={section.grid_cols}
            width={box.width}
            height={box.height}
            tiles={section.tiles}
            fullImageUrl={section.painting.full_image_url}
            revealed={section.revealed}
            onUrlExpired={onUrlExpired}
          />
        </View>
      </View>
      <View pointerEvents="none" style={styles.piece}>
        <PuzzlePiece />
      </View>
    </Pressable>
  );
}

function PuzzlePiece() {
  return (
    <Svg width={PIECE} height={PIECE} viewBox="0 0 32 32">
      <Path
        d="M3 9 H11 A4.5 4.5 0 1 1 20 9 H27 V15.5 A4.5 4.5 0 1 1 27 24.5 V30 H3 V24 A4 4 0 1 0 3 16 Z"
        fill={darkMapColors.puzzle}
        stroke={darkMapColors.puzzleEdge}
        strokeWidth={1.5}
        strokeLinejoin="round"
      />
    </Svg>
  );
}

const styles = StyleSheet.create({
  shadow: {
    position: "absolute",
    left: -6,
    top: 10,
    borderRadius: 6,
    backgroundColor: darkMapColors.shadow,
    opacity: 0.75,
  },
  frame: {
    padding: FINAL_CANVAS.frame,
    paddingBottom: FINAL_CANVAS.frame - EDGE,
    borderRadius: 6,
    borderBottomWidth: EDGE,
    backgroundColor: darkMapColors.frame,
    borderBottomColor: darkMapColors.frameShade,
  },
  canvas: { borderRadius: 2, overflow: "hidden", backgroundColor: "#2A2320" },
  piece: { position: "absolute", right: -PIECE / 2 + 2, bottom: -PIECE / 2 + 6 },
  pressed: { transform: [{ scale: 0.97 }] },
});
