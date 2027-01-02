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
import { colors, playFonts, spacing, tubeColors } from "@/theme";

// What the tube's height means (specs/035-title-bar): a line on the paint with the player's brushes beside it,
// and over the tube the next level with where it begins. Each number draws only itself as it runs.

const BRUSH: ImageSource = require("../../../assets/icons/icon-art-pen.png");
const MAX_FONT_SCALE = 1.15;
/** The button over the tube, and its room with the gap under it. */
const NEXT_BUTTON = 32;
const NEXT_EDGE = 3;
export const NEXT_HEIGHT = NEXT_BUTTON + 6;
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

/**
 * "Colorist · 650 ›" over the tube, a small button: a tap there, or anywhere on the tube, opens the whole road
 * (the parent takes the touch, and says when it is `pressed`). Placed by its parent.
 */
export function NextMark({ total, rules, pressed }: { total: SharedValue<number>; rules: BrushRules; pressed: boolean }) {
  const { i18n } = useTranslation();
  const text = useTitleText();
  const place = placeAt(useWhole(total), rules);
  return (
    <View style={[styles.nextRow, pressed && styles.nextPressed]}>
      <AppText style={styles.next} numberOfLines={1} maxFontSizeMultiplier={MAX_FONT_SCALE}>
        {`${text.full(placeOfLevel(place.level + 1, rules))} · ${place.to.toLocaleString(i18n.language)}`}
      </AppText>
      <SymbolView name={{ ios: "chevron.right", android: "chevron_right" }} size={13} weight="bold" tintColor={colors.text} />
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
  nextRow: {
    height: NEXT_BUTTON,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingLeft: spacing.lg,
    paddingRight: spacing.md,
    borderRadius: NEXT_BUTTON / 2,
    backgroundColor: colors.violet,
    borderBottomWidth: NEXT_EDGE,
    borderBottomColor: colors.violetEdge,
  },
  // Down onto its edge.
  nextPressed: { height: NEXT_BUTTON - NEXT_EDGE, borderBottomWidth: 0, transform: [{ translateY: NEXT_EDGE }] },
  next: { fontFamily: playFonts.bodyBold, fontSize: 16, lineHeight: 22, color: colors.text, textAlign: "center" },
  total: { position: "absolute", height: LABEL, flexDirection: "row", alignItems: "center" },
  line: { height: LINE, borderRadius: LINE / 2, backgroundColor: tubeColors.level },
  count: { marginLeft: 6, fontFamily: playFonts.heading, fontSize: 24, lineHeight: 30, color: colors.text, fontVariant: ["tabular-nums"] },
  brush: { width: 24, height: 24, marginLeft: 2 },
});
