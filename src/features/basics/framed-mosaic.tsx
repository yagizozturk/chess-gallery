import { StyleSheet, View } from "react-native";

import type { JourneySection } from "@/api/types";
import { TileMosaic } from "@/features/map/tile-mosaic";
import { darkMapColors } from "@/theme";

/** The frame's thicker lower edge, as a share of its sides. */
const EDGE = 0.6;

/** The largest picture that fits, its frame included. */
export function mosaicSize({ painting }: JourneySection, maxWidth: number, maxHeight: number, frame: number): { width: number; height: number } {
  const aspect = painting.width / painting.height;
  const height = Math.max(0, Math.min((maxWidth - 2 * frame) / aspect, maxHeight - frame * (2 + EDGE)));
  return { width: Math.round(height * aspect), height: Math.round(height) };
}

type FramedMosaicProps = {
  section: JourneySection;
  /** The picture's size; the frame is around it. */
  width: number;
  height: number;
  frame: number;
  accessibilityLabel: string;
  /** This tile's cloth lifts off once. */
  liftTile?: number | null;
  liftHoldMs?: number;
  liftMs?: number;
};

/** The lessons' painting as far as it is open, in the map's cream frame. Never its name. */
export function FramedMosaic({ section, width, height, frame, accessibilityLabel, liftTile = null, liftHoldMs, liftMs }: FramedMosaicProps) {
  return (
    <View
      style={[styles.frame, { padding: frame, borderBottomWidth: Math.round(frame * EDGE) }]}
      accessible
      accessibilityRole="image"
      accessibilityLabel={accessibilityLabel}
    >
      <TileMosaic
        rows={section.grid_rows}
        cols={section.grid_cols}
        width={width}
        height={height}
        tiles={section.tiles}
        liftTileIndex={liftTile}
        liftHoldMs={liftHoldMs}
        liftMs={liftMs}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  frame: { borderRadius: 8, backgroundColor: darkMapColors.frame, borderBottomColor: darkMapColors.frameShade },
});
