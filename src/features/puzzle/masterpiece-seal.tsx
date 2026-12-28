import { useTranslation } from "react-i18next";
import { StyleSheet, View } from "react-native";
import Animated, { type SharedValue, useAnimatedStyle } from "react-native-reanimated";
import Svg, { Circle, Path } from "react-native-svg";

import { AppText } from "@/components/app-text";
import { HeadingGlyphs } from "@/components/heading-glyphs";
import { playFonts, tubeColors } from "@/theme";

// The seal of a puzzle solved as well as it can be (specs/035-title-bar): a gold rosette and "Masterpiece!" on a
// band over it, stamped beside the tube, a little askew.

export const SEAL_WIDTH = 112;
export const SEAL_HEIGHT = 92;
const DISC = 76;
const TEETH = 14;
const STAR = "M38 17L43.9 29.9L58 31.5L47.6 41.1L50.3 55L38 48.1L25.7 55L28.4 41.1L18 31.5L32.1 29.9Z";

/** A rosette: a circle with a wavy rim. */
const ROSETTE = (() => {
  const points = Array.from({ length: TEETH * 8 }, (_, i) => {
    const angle = (i / (TEETH * 8)) * Math.PI * 2;
    const r = DISC / 2 - 2.5 + Math.cos(angle * TEETH) * 2;
    return `${(DISC / 2 + Math.cos(angle) * r).toFixed(2)} ${(DISC / 2 + Math.sin(angle) * r).toFixed(2)}`;
  });
  return `M${points.join("L")}Z`;
})();

/** progress: 0 nothing, 1 stamped. */
export function MasterpieceSeal({ progress }: { progress: SharedValue<number> }) {
  const { t } = useTranslation();
  const stamp = useAnimatedStyle(() => ({
    opacity: Math.min(1, progress.value * 2),
    transform: [{ rotate: "-10deg" }, { scale: 1.8 - 0.8 * progress.value }],
  }));
  const text = t("puzzle.result.masterpiece");
  return (
    <Animated.View style={[styles.seal, stamp]} accessible accessibilityLabel={text}>
      <Svg width={DISC} height={DISC + 3}>
        <Path d={ROSETTE} y={3} fill={tubeColors.goldEdge} />
        <Path d={ROSETTE} fill={tubeColors.gold} />
        <Circle cx={DISC / 2} cy={DISC / 2} r={DISC / 2 - 9} fill="none" stroke={tubeColors.goldLight} strokeWidth={2} />
        <Path d={STAR} fill={tubeColors.goldLight} />
      </Svg>
      <View style={styles.band}>
        <AppText style={styles.text} numberOfLines={1} adjustsFontSizeToFit maxFontSizeMultiplier={1}>
          <HeadingGlyphs>{text}</HeadingGlyphs>
        </AppText>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  seal: { width: SEAL_WIDTH, height: SEAL_HEIGHT, alignItems: "center" },
  band: {
    position: "absolute",
    bottom: 0,
    width: SEAL_WIDTH,
    height: 30,
    borderRadius: 8,
    paddingHorizontal: 8,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: tubeColors.frame,
    borderBottomWidth: 3,
    borderBottomColor: tubeColors.frameEdge,
  },
  text: { fontFamily: playFonts.heading, fontSize: 16, lineHeight: 20, color: tubeColors.sealText, textAlign: "center" },
});
