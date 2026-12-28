import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import { StyleSheet, View } from "react-native";
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from "react-native-reanimated";

import { AppText } from "@/components/app-text";

import { type BrushRules, fillAt, levelCount, type LevelNotch, levelStrip, placeAt } from "@/features/titles/title-rules";
import { useTitleText } from "@/features/titles/use-title-text";
import { colors, playFonts, tubeColors } from "@/theme";

// The title over the map and on the profile (specs/035-title-bar): its name and tier, the paint tube lying
// down, thin, and what is left to the next level. Under the tube, every tier there is: a notch a tier, a group a
// title, the ones passed in gold, so the whole road shows while the tube still fills one level at a time.

const MAX_FONT_SCALE = 1.2;

const SIZES = {
  // Fits the top bar's height.
  small: { tube: 11, bowl: 16, frame: 2, notch: 4, title: { fontSize: 16, lineHeight: 19 }, next: { fontSize: 12, lineHeight: 15 }, gap: 2 },
  large: { tube: 18, bowl: 30, frame: 3, notch: 6, title: { fontSize: 28, lineHeight: 34 }, next: { fontSize: 16, lineHeight: 22 }, gap: 6 },
} as const;

type TitleBarProps = { total: number; rules: BrushRules; size?: keyof typeof SIZES };

export function TitleBar({ total, rules, size = "small" }: TitleBarProps) {
  const { t } = useTranslation();
  const text = useTitleText();
  const place = placeAt(total, rules);
  const look = SIZES[size];
  const title = text.full(place);
  const next = text.next(total, place);
  const count = levelCount(rules);
  const level = t("titles.levelOf", { level: Math.min(place.level, count), count });
  return (
    <View style={[styles.bar, { gap: look.gap }]} accessible accessibilityLabel={`${title}. ${level}. ${next}`}>
      <AppText style={[styles.title, look.title]} numberOfLines={1} adjustsFontSizeToFit maxFontSizeMultiplier={MAX_FONT_SCALE}>
        {title}
      </AppText>
      <FlatTube level={place.level} fill={fillAt(total, place)} look={look} />
      <LevelStrip notches={levelStrip(place, rules)} height={look.notch} />
      <AppText style={[styles.next, look.next]} numberOfLines={1} adjustsFontSizeToFit maxFontSizeMultiplier={MAX_FONT_SCALE}>
        {next}
      </AppText>
    </View>
  );
}

/** The tube on its side: the bowl on the left, the paint running to the right. */
function FlatTube({ level, fill, look }: { level: number; fill: number; look: (typeof SIZES)[keyof typeof SIZES] }) {
  const still = useReducedMotion();
  const shown = useSharedValue(fill);
  const { tube, bowl, frame } = look;

  useEffect(() => {
    shown.value = still ? fill : withTiming(fill, { duration: 600 });
    // Another level starts from its own beginning, not from where the last one stood.
  }, [fill, level, shown, still]);
  const paint = useAnimatedStyle(() => ({ width: `${shown.value * 100}%` }));

  return (
    <View style={{ height: bowl, justifyContent: "center" }}>
      <View
        style={[styles.stem, { height: tube, borderWidth: frame, borderRadius: tube / 2, marginLeft: bowl / 2, paddingLeft: bowl / 2 - frame }]}
      >
        <View style={styles.inside}>
          <Animated.View style={[styles.paint, { borderTopRightRadius: tube / 2, borderBottomRightRadius: tube / 2 }, paint]} />
        </View>
      </View>
      <View style={[styles.bowl, { width: bowl, height: bowl, borderRadius: bowl / 2, borderWidth: frame }]} />
    </View>
  );
}

/** Every tier: a group a title, the passed ones gold, the current one in the tube's paint. */
function LevelStrip({ notches, height }: { notches: LevelNotch[][]; height: number }) {
  return (
    <View style={[styles.strip, { height, gap: height + 1 }]}>
      {notches.map((group, title) => (
        <View key={title} style={[styles.group, { gap: Math.max(1, height / 3) }]}>
          {group.map((notch, tier) => (
            <View key={tier} style={[styles.notch, { borderRadius: height / 2 }, NOTCH[notch]]} />
          ))}
        </View>
      ))}
    </View>
  );
}

const NOTCH = StyleSheet.create({
  passed: { backgroundColor: tubeColors.gold },
  current: { backgroundColor: tubeColors.paintTop },
  ahead: { backgroundColor: tubeColors.markTrack },
});

const styles = StyleSheet.create({
  bar: { alignSelf: "stretch" },
  title: { fontFamily: playFonts.heading, color: colors.text },
  next: { fontFamily: playFonts.bodyBold, color: colors.accent },
  stem: { overflow: "hidden", borderColor: tubeColors.frame, backgroundColor: tubeColors.empty },
  inside: { flex: 1 },
  paint: { height: "100%", backgroundColor: tubeColors.paintTop },
  bowl: { position: "absolute", left: 0, borderColor: tubeColors.frame, backgroundColor: tubeColors.paintBottom },
  strip: { flexDirection: "row", alignSelf: "stretch" },
  group: { flex: 1, flexDirection: "row" },
  notch: { flex: 1, height: "100%" },
});
