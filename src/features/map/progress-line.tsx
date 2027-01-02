import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import { StyleSheet, View } from "react-native";
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";

import { AppText } from "@/components/app-text";
import { darkMapColors, playFonts, spacing, tubeColors } from "@/theme";

const FILL_MS = 700;
// Its rows have fixed heights, so its text may only grow so much.
const MAX_FONT_SCALE = 1.15;

type ProgressLineProps = {
  open: number;
  total: number;
  /** wide and small: the map's section card; stage: on the dark wall of the result screen. */
  size?: "wide" | "small" | "stage";
};

/** How much of the painting is open: one bar, whatever the number of tiles, and the count beside it. It fills as `open` grows. */
export function ProgressLine({ open, total, size = "wide" }: ProgressLineProps) {
  const { t } = useTranslation();
  const share = total > 0 ? Math.min(1, Math.max(0, open / total)) : 0;
  const filled = useSharedValue(share);
  useEffect(() => {
    filled.value = withTiming(share, { duration: FILL_MS, easing: Easing.out(Easing.cubic) });
  }, [filled, share]);
  const fill = useAnimatedStyle(() => ({ width: `${filled.value * 100}%` }));
  return (
    <View style={styles.row} pointerEvents="none" accessible accessibilityLabel={t("map.tilesOpen", { open, total })}>
      <View style={[styles.track, size === "small" && styles.smallTrack, size === "stage" && styles.stageTrack]}>
        <Animated.View style={[styles.fill, fill]} />
      </View>
      <AppText style={[styles.count, size === "stage" && styles.stageCount]} numberOfLines={1} maxFontSizeMultiplier={MAX_FONT_SCALE}>
        {t("map.progress", { open, total })}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  track: { flex: 1, height: 10, borderRadius: 5, overflow: "hidden", backgroundColor: "rgba(0, 0, 0, 0.26)" },
  smallTrack: { height: 6, borderRadius: 3 },
  stageTrack: { height: 12, borderRadius: 6, backgroundColor: tubeColors.markTrack },
  fill: { height: "100%", borderRadius: 6, backgroundColor: darkMapColors.spark },
  count: { fontFamily: playFonts.bodyBold, fontSize: 14, lineHeight: 18, color: "rgba(255, 255, 255, 0.92)", fontVariant: ["tabular-nums"] },
  stageCount: { fontSize: 20, lineHeight: 26, color: "#FFFFFF" },
});
