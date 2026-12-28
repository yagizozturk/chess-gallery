import { Image, type ImageSource } from "expo-image";
import { SymbolView } from "expo-symbols";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { StyleSheet, type StyleProp, type TextStyle, View } from "react-native";
import Animated, { type SharedValue, useAnimatedReaction, useAnimatedStyle } from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";

import { AppText } from "@/components/app-text";
import { type BrushRules, placeAt, placeOfLevel } from "@/features/titles/title-rules";
import type { TubeShape } from "@/features/titles/tube-path";
import { useTitleText } from "@/features/titles/use-title-text";
import { colors, playFonts, tubeColors } from "@/theme";

// What the tube's height means (specs/035-title-bar): a line on the paint with the player's brushes beside it,
// and over the tube the next level with where it begins. Each number draws only itself as it runs.

const BRUSH: ImageSource = require("../../../assets/icons/icon-art-pen.png");
const MAX_FONT_SCALE = 1.15;
export const NEXT_HEIGHT = 28;
const LINE = 3;
const LABEL = 32;
/** How far the line reaches out of the tube, to its number. */
const REACH = 16;

/** A shared number in whole steps. */
function useWhole(value: SharedValue<number>): number {
  const [whole, setWhole] = useState(() => Math.round(value.value));
  useAnimatedReaction(
    () => Math.round(value.value),
    (now, before) => {
      if (now !== before) scheduleOnRN(setWhole, now);
    },
  );
  return whole;
}

type CountTextProps = { value: SharedValue<number>; format: (value: number) => string; style: StyleProp<TextStyle>; /** Shrink into its room. */ fit?: boolean };

export function CountText({ value, format, style, fit = false }: CountTextProps) {
  return (
    <AppText style={style} numberOfLines={1} adjustsFontSizeToFit={fit} maxFontSizeMultiplier={MAX_FONT_SCALE}>
      {format(useWhole(value))}
    </AppText>
  );
}

/** "Journeyman II · 650 ›" over the tube: a tap there opens the whole road. Placed by its parent. */
export function NextMark({ total, rules }: { total: SharedValue<number>; rules: BrushRules }) {
  const { i18n } = useTranslation();
  const text = useTitleText();
  const place = placeAt(useWhole(total), rules);
  return (
    <View style={styles.nextRow}>
      <AppText style={styles.next} numberOfLines={1} maxFontSizeMultiplier={MAX_FONT_SCALE}>
        {`${text.full(placeOfLevel(place.level + 1, rules))} · ${place.to.toLocaleString(i18n.language)}`}
      </AppText>
      <SymbolView name={{ ios: "chevron.right", android: "chevron_right" }} size={12} weight="bold" tintColor={colors.accent} />
    </View>
  );
}

type TotalMarkProps = { shape: TubeShape; fill: SharedValue<number>; total: SharedValue<number>; /** The tube's middle and top in the parent. */ x: number; y: number };

/** The line on the paint's surface, and the brushes the player has. */
export function TotalMark({ shape, fill, total, x, y }: TotalMarkProps) {
  const { i18n } = useTranslation();
  const { emptyY, fullY, innerWidth } = shape;
  const follow = useAnimatedStyle(() => ({ transform: [{ translateY: emptyY + (fullY - emptyY) * fill.value }] }));
  return (
    <Animated.View style={[styles.total, { left: x - innerWidth / 2, top: y - LABEL / 2 }, follow]}>
      <View style={[styles.line, { width: innerWidth + REACH }]} />
      <CountText value={total} format={(value) => value.toLocaleString(i18n.language)} style={styles.count} />
      <Image source={BRUSH} style={styles.brush} contentFit="contain" />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  nextRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  next: { fontFamily: playFonts.bodyBold, fontSize: 16, lineHeight: 22, color: colors.accent, textAlign: "center" },
  total: { position: "absolute", height: LABEL, flexDirection: "row", alignItems: "center" },
  line: { height: LINE, borderRadius: LINE / 2, backgroundColor: tubeColors.level },
  count: { marginLeft: 6, fontFamily: playFonts.heading, fontSize: 24, lineHeight: 30, color: colors.text, fontVariant: ["tabular-nums"] },
  brush: { width: 24, height: 24, marginLeft: 2 },
});
