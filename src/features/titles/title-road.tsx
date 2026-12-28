import { SymbolView } from "expo-symbols";
import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { StyleSheet, View } from "react-native";
import Animated, { type SharedValue, useAnimatedStyle } from "react-native-reanimated";

import { AppText } from "@/components/app-text";
import { HeadingGlyphs } from "@/components/heading-glyphs";
import { type BrushRules, roadRowOf, type RoadStep, type TitlePlace, titleRoad } from "@/features/titles/title-rules";
import { useTitleText } from "@/features/titles/use-title-text";
import { colors, playFonts, radius, spacing } from "@/theme";

// The road of the titles (specs/035-title-bar): all seven, the end on top as on the map, the player's own
// opened into its levels, each with the brushes it begins at. On the profile it stands still; on the result
// screen, when a level is passed, the player's mark climbs from the old level to the new one.

/** The titles ahead: there to be seen, not reached. */
const AHEAD = 0.5;
const MAX_FONT_SCALE = 1.15;
export const ROAD_ROWS = 9;

type TitleRoadProps = {
  place: TitlePlace;
  rules: BrushRules;
  rowHeight: number;
  /** The level the mark climbs from, and how far it is (0 to 1). Left out: it stands on the player's level. */
  climb?: { from: number; progress: SharedValue<number> };
};

export function TitleRoad({ place, rules, rowHeight, climb }: TitleRoadProps) {
  const road = useMemo(() => titleRoad(place, rules), [place, rules]);
  const here = roadRowOf(place.level, road);
  const start = climb ? roadRowOf(climb.from, road) : here;
  const progress = climb?.progress;
  const firstExact = road.findIndex((step) => step.exact);
  const exact = road.filter((step) => step.exact).length;

  const mark = useAnimatedStyle(() => {
    const done = progress ? progress.value : 1;
    return { transform: [{ translateY: (start + (here - start) * done) * rowHeight }] };
  });

  return (
    <View style={{ height: road.length * rowHeight }}>
      <View style={[styles.group, { top: firstExact * rowHeight, height: exact * rowHeight }]} />
      <Animated.View style={[styles.mark, { height: rowHeight }, mark]}>
        <SymbolView name={{ ios: "paintbrush.pointed.fill", android: "brush" }} size={ICON} tintColor={colors.text} />
      </Animated.View>
      {road.map((step, index) => (
        <Row key={step.place.level} step={step} height={rowHeight} left={index === start && start !== here} progress={progress} />
      ))}
    </View>
  );
}

type RowProps = { step: RoadStep; height: number; /** The mark starts here and climbs away. */ left: boolean; progress: SharedValue<number> | undefined };

function Row({ step, height, left, progress }: RowProps) {
  const { i18n } = useTranslation();
  const text = useTitleText();
  const { state } = step;
  // The new level lights up as the mark comes; the tick of the old one shows once it has gone.
  const words = useAnimatedStyle(() => {
    const done = progress ? progress.value : 1;
    return { opacity: state === "ahead" ? AHEAD : state === "current" ? AHEAD + (1 - AHEAD) * done : 1 };
  });
  const icon = useAnimatedStyle(() => ({ opacity: left && progress ? progress.value : 1 }));
  return (
    <Animated.View style={[styles.row, { height }, words]} accessible accessibilityState={{ selected: state === "current" }}>
      <Animated.View style={[styles.icon, icon]}>
        {state === "current" ? null : (
          <SymbolView
            name={state === "ahead" ? { ios: "lock.fill", android: "lock" } : { ios: "checkmark.circle.fill", android: "check_circle" }}
            size={ICON}
            tintColor={colors.accent}
          />
        )}
      </Animated.View>
      <AppText style={styles.name} numberOfLines={1} maxFontSizeMultiplier={MAX_FONT_SCALE}>
        <HeadingGlyphs>{text.full(step.place)}</HeadingGlyphs>
      </AppText>
      <AppText style={[styles.from, state === "current" && styles.fromNow]} numberOfLines={1} maxFontSizeMultiplier={MAX_FONT_SCALE}>
        {step.place.from.toLocaleString(i18n.language)}
      </AppText>
    </Animated.View>
  );
}

const ICON = 20;

const styles = StyleSheet.create({
  // Holds the levels of the player's title together.
  group: { position: "absolute", left: 0, right: 0, borderRadius: radius.lg, backgroundColor: colors.surfacePressed },
  mark: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    justifyContent: "center",
    paddingHorizontal: spacing.md,
    borderRadius: radius.lg,
    backgroundColor: colors.violet,
  },
  row: { flexDirection: "row", alignItems: "center", gap: spacing.md, paddingHorizontal: spacing.md },
  icon: { width: ICON, height: ICON },
  name: { flex: 1, fontFamily: playFonts.heading, fontSize: 18, lineHeight: 24, color: colors.text },
  from: { fontFamily: playFonts.bodyBold, fontSize: 16, lineHeight: 22, color: colors.textMuted, fontVariant: ["tabular-nums"] },
  fromNow: { color: colors.text },
});
