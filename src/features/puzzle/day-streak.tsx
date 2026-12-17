import * as Haptics from "expo-haptics";
import { Image, type ImageSource } from "expo-image";
import { SymbolView } from "expo-symbols";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { ScrollView, StyleSheet, useWindowDimensions, View } from "react-native";
import Animated, {
  FadeIn,
  FadeInUp,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
  ZoomIn,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Defs, Ellipse, Path, RadialGradient, Stop } from "react-native-svg";

import type { DayStreak as DayStreakData } from "@/api/types";
import { AppText } from "@/components/app-text";
import { weekDayStates, type WeekDayState } from "@/features/puzzle/day-streak-week";
import { PuzzleButton } from "@/features/puzzle/puzzle-ui";
import { colors, dayStreakColors, playFonts, spacing } from "@/theme";

// The day streak screen (specs/024-day-streak-screen): after the result of the day's first solve, once a
// day. "◆ DAILY STREAK ◆", the knight with a burning mane among sparks, the count ticking up by today's
// solve, "day streak!", the week from Monday with today's flame lit, and Continue.

const KNIGHT: ImageSource = require("../../../assets/streak/streak-knight.png");
/** The picture's height / width (600 × 668). */
const KNIGHT_ASPECT = 668 / 600;
const MAX_CONTENT = 460;
const MIN_KNIGHT = 130;
const MAX_KNIGHT = 260;
/** When today's day is added: the count ticks and today's flame lights. */
const TICK_MS = 900;
const MAX_DAY = 46;
// The texts are big and their boxes fixed, so they may only grow so much.
const MAX_FONT_SCALE = 1.2;

/** A four-pointed star or a fire drop around the knight, at a share of the knight's box. */
type Spark = { kind: "star" | "drop"; x: number; y: number; size: number; color: string; delay: number };

// Placed as in the mockup: violet and gold stars on both sides, drops flying off the mane.
const SPARKS: Spark[] = [
  { kind: "drop", x: 0.2, y: 0.02, size: 0.075, color: dayStreakColors.drop, delay: 0 },
  { kind: "drop", x: 0.86, y: 0.08, size: 0.065, color: dayStreakColors.drop, delay: 500 },
  { kind: "drop", x: 0.74, y: 0.58, size: 0.08, color: dayStreakColors.drop, delay: 900 },
  { kind: "star", x: 0.04, y: 0.2, size: 0.09, color: dayStreakColors.sparkViolet, delay: 200 },
  { kind: "star", x: -0.04, y: 0.36, size: 0.085, color: dayStreakColors.spark, delay: 700 },
  { kind: "star", x: 0.02, y: 0.76, size: 0.075, color: dayStreakColors.sparkViolet, delay: 1100 },
  { kind: "star", x: 0.92, y: 0.52, size: 0.085, color: dayStreakColors.sparkViolet, delay: 400 },
  { kind: "star", x: 0.88, y: 0.84, size: 0.075, color: dayStreakColors.spark, delay: 800 },
];

const STAR_PATH = "M12 1C12.9 7.6 16.4 11.1 23 12C16.4 12.9 12.9 16.4 12 23C11.1 16.4 7.6 12.9 1 12C7.6 11.1 11.1 7.6 12 1Z";
const DROP_PATH = "M12 1C15 6 19 10 19 15A7 7 0 0 1 5 15C5 10 9 6 12 1Z";

/** A spark that twinkles, still with Reduce Motion. */
function SparkView({ spark, box, still }: { spark: Spark; box: number; still: boolean }) {
  const scale = useSharedValue(1);
  useEffect(() => {
    if (still) return;
    scale.value = withDelay(spark.delay, withRepeat(withSequence(withTiming(0.7, { duration: 700 }), withTiming(1, { duration: 700 })), -1));
  }, [scale, spark.delay, still]);
  const style = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  const size = Math.round(box * spark.size);

  return (
    <Animated.View
      entering={FadeIn.delay(300 + spark.delay / 3).duration(300)}
      style={[{ position: "absolute", left: spark.x * box, top: spark.y * box * KNIGHT_ASPECT, width: size, height: size }, style]}
    >
      <Svg width={size} height={size} viewBox="0 0 24 24">
        <Path d={spark.kind === "star" ? STAR_PATH : DROP_PATH} fill={spark.color} />
      </Svg>
    </Animated.View>
  );
}

/** The warm light behind the knight. */
function Glow({ size }: { size: number }) {
  return (
    <Svg
      width={size}
      height={size}
      style={{ position: "absolute", left: "50%", top: "50%", marginLeft: -size / 2, marginTop: -size / 2 }}
      pointerEvents="none"
    >
      <Defs>
        <RadialGradient id="streakGlow" cx="50%" cy="50%" rx="50%" ry="50%">
          <Stop offset="0" stopColor={dayStreakColors.glow} stopOpacity={0.38} />
          <Stop offset="1" stopColor={dayStreakColors.glow} stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Ellipse cx={size / 2} cy={size / 2} rx={size / 2} ry={size / 2} fill="url(#streakGlow)" />
    </Svg>
  );
}

/** The knight, bouncing in and floating; still with Reduce Motion. */
function Knight({ width, still }: { width: number; still: boolean }) {
  const lift = useSharedValue(0);
  useEffect(() => {
    if (still) return;
    lift.value = withDelay(600, withRepeat(withSequence(withTiming(-6, { duration: 1300 }), withTiming(0, { duration: 1300 })), -1));
  }, [lift, still]);
  const style = useAnimatedStyle(() => ({ transform: [{ translateY: lift.value }] }));
  const height = Math.round(width * KNIGHT_ASPECT);

  return (
    <View style={{ width, height }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Glow size={width * 1.6} />
      {SPARKS.map((spark, index) => (
        <SparkView key={index} spark={spark} box={width} still={still} />
      ))}
      <Animated.View entering={ZoomIn.springify().damping(11).delay(100)} style={style}>
        <Image source={KNIGHT} style={{ width, height }} contentFit="contain" />
      </Animated.View>
    </View>
  );
}

/** The count in gold on an orange edge, popping when today's day is added. */
function Count({ value, size, pop }: { value: number; size: number; pop: number }) {
  const scale = useSharedValue(1);
  useEffect(() => {
    if (pop === 0) return;
    scale.value = withSequence(withTiming(1.25, { duration: 140 }), withSpring(1, { damping: 7 }));
  }, [pop, scale]);
  const style = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  const text = { fontSize: size, lineHeight: Math.round(size * 1.15) };
  const edge = Math.max(4, Math.round(size * 0.06));

  return (
    <Animated.View style={[style, { paddingBottom: edge }]}>
      <AppText style={[styles.count, text, styles.countEdge, { top: edge }]} maxFontSizeMultiplier={1}>
        {value}
      </AppText>
      <AppText style={[styles.count, text]} maxFontSizeMultiplier={1}>
        {value}
      </AppText>
    </Animated.View>
  );
}

type DayProps = { label: string; state: WeekDayState; size: number };

/** One day of the week: its name over a gold coin with a tick, today's flame, or an empty purple coin. */
function Day({ label, state, size }: DayProps) {
  const { t } = useTranslation();
  const icon = Math.round(size * 0.5);
  const a11y = state === "done" ? `${label}, ${t("puzzle.dayStreak.solved")}` : state === "today" ? `${label}, ${t("puzzle.dayStreak.today")}` : label;
  return (
    <View style={styles.day} accessible accessibilityLabel={a11y}>
      <AppText style={styles.dayName} numberOfLines={1} adjustsFontSizeToFit maxFontSizeMultiplier={MAX_FONT_SCALE}>
        {label}
      </AppText>
      {state === "done" ? (
        <View style={[styles.coin, styles.done, { width: size, height: size, borderRadius: size / 2 }]}>
          <SymbolView name={{ ios: "checkmark", android: "check" }} size={icon} weight="heavy" tintColor={dayStreakColors.tick} />
        </View>
      ) : state === "today" ? (
        <Animated.View
          entering={ZoomIn.springify().damping(9)}
          style={[styles.coin, styles.today, { width: size, height: size, borderRadius: size / 2 }]}
        >
          <SymbolView name={{ ios: "flame.fill", android: "local_fire_department" }} size={icon} tintColor={dayStreakColors.flame} />
        </Animated.View>
      ) : (
        <View style={[styles.coin, styles.empty, { width: size, height: size, borderRadius: size / 2 }]} />
      )}
    </View>
  );
}

type DayStreakProps = {
  visible: boolean;
  streak: DayStreakData | null;
  onContinue: () => void;
};

/**
 * The full screen after the result of the day's first solve, over the result (the puzzle screen's last
 * child). Only Continue or Android back (handled by the puzzle screen) take it away.
 */
export function DayStreakScreen({ visible, streak, onContinue }: DayStreakProps) {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const still = useReducedMotion();
  // Today's day comes in after a moment: the count ticks from yesterday's and today's flame lights.
  const [ticked, setTicked] = useState(still);

  useEffect(() => {
    if (!visible || ticked) return;
    const timeout = setTimeout(() => {
      setTicked(true);
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    }, TICK_MS);
    return () => clearTimeout(timeout);
  }, [ticked, visible]);

  if (!visible || !streak) return null;

  const contentWidth = Math.min(width - 2 * spacing.xl, MAX_CONTENT);
  const knight = Math.round(Math.max(MIN_KNIGHT, Math.min(MAX_KNIGHT, contentWidth * 0.55, height * 0.26)));
  const countSize = Math.round(Math.max(84, Math.min(132, height * 0.14)));
  const weekdays = t("puzzle.dayStreak.weekdays", { returnObjects: true }) as string[];
  const daySize = Math.min(MAX_DAY, Math.floor((contentWidth - 2 * spacing.md - 6 * spacing.sm) / 7));
  const shown = ticked ? streak.count : Math.max(0, streak.count - 1);
  const days = weekDayStates(streak, ticked);

  return (
    <Animated.View entering={FadeIn.duration(250)} style={styles.screen} accessibilityViewIsModal>
      <ScrollView
        bounces={false}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.scroll, { paddingTop: insets.top + spacing.md, paddingBottom: insets.bottom + spacing.lg }]}
      >
        <View style={[styles.eyebrowRow, { width: contentWidth }]}>
          <View style={styles.line} />
          <View style={styles.diamond} />
          <AppText style={styles.eyebrow} numberOfLines={1} maxFontSizeMultiplier={MAX_FONT_SCALE} accessibilityRole="header">
            {t("puzzle.dayStreak.eyebrow")}
          </AppText>
          <View style={styles.diamond} />
          <View style={styles.line} />
        </View>

        <View style={styles.hero}>
          <Knight width={knight} still={still} />
          <View style={styles.heading} accessible accessibilityLabel={t("puzzle.dayStreak.a11y", { count: streak.count })}>
            <Count value={shown} size={countSize} pop={ticked && !still ? 1 : 0} />
            <Animated.View entering={FadeInUp.delay(250).duration(300)}>
              <AppText style={styles.days} numberOfLines={1} adjustsFontSizeToFit maxFontSizeMultiplier={MAX_FONT_SCALE}>
                {t("puzzle.dayStreak.days")}
              </AppText>
            </Animated.View>
          </View>
        </View>

        <Animated.View entering={FadeInUp.delay(400).duration(300)} style={[styles.week, { width: contentWidth }]}>
          {weekdays.map((label, index) => (
            <Day
              key={index}
              label={label}
              size={daySize}
              state={days[index] ?? "empty"}
            />
          ))}
        </Animated.View>

        <Animated.View entering={FadeInUp.delay(600).duration(300)} style={{ width: contentWidth }}>
          <PuzzleButton title={t("puzzle.dayStreak.continue")} onPress={onContinue} />
        </Animated.View>
      </ScrollView>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  screen: { position: "absolute", top: 0, right: 0, bottom: 0, left: 0, zIndex: 11, backgroundColor: colors.background },
  scroll: { flexGrow: 1, alignItems: "center", paddingHorizontal: spacing.xl, gap: spacing.lg },
  eyebrowRow: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  line: { flex: 1, height: 3, borderRadius: 2, backgroundColor: dayStreakColors.line },
  diamond: { width: 10, height: 10, transform: [{ rotate: "45deg" }], backgroundColor: dayStreakColors.diamond },
  eyebrow: {
    fontFamily: playFonts.heading,
    fontSize: 20,
    lineHeight: 26,
    letterSpacing: 2.6,
    textTransform: "uppercase",
    color: dayStreakColors.eyebrow,
  },
  hero: { flexGrow: 1, alignItems: "center", justifyContent: "center", gap: spacing.xs },
  heading: { alignItems: "center" },
  count: { fontFamily: playFonts.heading, color: dayStreakColors.number, textAlign: "center", fontVariant: ["tabular-nums"] },
  countEdge: { position: "absolute", left: 0, right: 0, color: dayStreakColors.numberEdge },
  days: { fontFamily: playFonts.heading, fontSize: 44, lineHeight: 52, color: dayStreakColors.days, textAlign: "center", marginTop: -spacing.xs },
  week: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    borderRadius: 28,
    borderWidth: 2,
    borderColor: dayStreakColors.weekRim,
    backgroundColor: dayStreakColors.week,
  },
  day: { alignItems: "center", gap: spacing.sm, flex: 1 },
  dayName: { fontFamily: playFonts.heading, fontSize: 17, lineHeight: 22, color: dayStreakColors.eyebrow },
  coin: { alignItems: "center", justifyContent: "center" },
  done: { backgroundColor: dayStreakColors.done, borderBottomWidth: 4, borderBottomColor: dayStreakColors.doneEdge },
  today: { backgroundColor: dayStreakColors.todayFace, borderWidth: 4, borderColor: dayStreakColors.todayRim },
  empty: { backgroundColor: dayStreakColors.empty },
});
