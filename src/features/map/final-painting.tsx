import { Image } from "expo-image";
import { useTranslation } from "react-i18next";
import { Pressable, StyleSheet, View } from "react-native";

import type { JourneySection } from "@/api/types";
import { fitPainting } from "@/features/map/layout";
import { FINAL_CANVAS } from "@/features/map/map-rows";
import { TileMosaic } from "@/features/map/tile-mosaic";
import { withButtonSound } from "@/features/sound/button-sound";
import { darkMapColors } from "@/theme";

const EDGE = 5;
const PIECE = 36;
const PIECE_SOURCE = require("../../../assets/map/icon-puzzle.png");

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
      onPress={withButtonSound(onPress)}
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
      <Image pointerEvents="none" source={PIECE_SOURCE} style={styles.piece} contentFit="contain" />
    </Pressable>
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
  piece: { position: "absolute", width: PIECE, height: PIECE, right: -PIECE / 2 + 2, bottom: -PIECE / 2 + 6 },
  pressed: { transform: [{ scale: 0.97 }] },
});
