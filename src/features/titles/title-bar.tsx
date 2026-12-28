import { useEffect } from "react";
import { StyleSheet, View } from "react-native";
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from "react-native-reanimated";

import { AppText } from "@/components/app-text";
import { HeadingGlyphs } from "@/components/heading-glyphs";
import { type BrushRules, fillAt, placeAt } from "@/features/titles/title-rules";
import { useTitleText } from "@/features/titles/use-title-text";
import { colors, playFonts, tubeColors } from "@/theme";

// The title on the profile (specs/035-title-bar): its name and tier, the paint tube lying down, and what is
// left to the next level.

const MAX_FONT_SCALE = 1.2;

const TUBE = 18;
const BOWL = 30;
const FRAME = 3;

export function TitleBar({ total, rules }: { total: number; rules: BrushRules }) {
  const text = useTitleText();
  const place = placeAt(total, rules);
  const title = text.full(place);
  const next = text.next(total, place, rules);
  return (
    <View style={styles.bar} accessible accessibilityLabel={`${title}. ${next}`}>
      <AppText style={styles.title} numberOfLines={1} adjustsFontSizeToFit maxFontSizeMultiplier={MAX_FONT_SCALE}>
        <HeadingGlyphs>{title}</HeadingGlyphs>
      </AppText>
      <FlatTube level={place.level} fill={fillAt(total, place)} />
      <AppText style={styles.next} numberOfLines={1} adjustsFontSizeToFit maxFontSizeMultiplier={MAX_FONT_SCALE}>
        {next}
      </AppText>
    </View>
  );
}

/** The tube on its side: the bowl on the left, the paint running to the right. */
function FlatTube({ level, fill }: { level: number; fill: number }) {
  const still = useReducedMotion();
  const shown = useSharedValue(fill);

  useEffect(() => {
    shown.value = still ? fill : withTiming(fill, { duration: 600 });
    // Another level starts from its own beginning, not from where the last one stood.
  }, [fill, level, shown, still]);
  const paint = useAnimatedStyle(() => ({ width: `${shown.value * 100}%` }));

  return (
    <View style={styles.tube}>
      <View style={styles.stem}>
        <View style={styles.inside}>
          <Animated.View style={[styles.paint, paint]} />
        </View>
      </View>
      <View style={styles.bowl} />
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { alignSelf: "stretch", gap: 6 },
  title: { fontFamily: playFonts.heading, fontSize: 28, lineHeight: 34, color: colors.text },
  next: { fontFamily: playFonts.bodyBold, fontSize: 16, lineHeight: 22, color: colors.accent },
  tube: { height: BOWL, justifyContent: "center" },
  stem: {
    height: TUBE,
    marginLeft: BOWL / 2,
    paddingLeft: BOWL / 2 - FRAME,
    borderWidth: FRAME,
    borderRadius: TUBE / 2,
    overflow: "hidden",
    borderColor: tubeColors.frame,
    backgroundColor: tubeColors.empty,
  },
  inside: { flex: 1 },
  paint: { height: "100%", borderTopRightRadius: TUBE / 2, borderBottomRightRadius: TUBE / 2, backgroundColor: tubeColors.paintTop },
  bowl: {
    position: "absolute",
    left: 0,
    width: BOWL,
    height: BOWL,
    borderRadius: BOWL / 2,
    borderWidth: FRAME,
    borderColor: tubeColors.frame,
    backgroundColor: tubeColors.paintBottom,
  },
});
