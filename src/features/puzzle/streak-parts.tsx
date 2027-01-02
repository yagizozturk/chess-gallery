import { SymbolView } from "expo-symbols";
import { useEffect } from "react";
import { StyleSheet, View } from "react-native";
import Animated, {
  FadeIn,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
  ZoomIn,
} from "react-native-reanimated";
import Svg, { Defs, Ellipse, Path, RadialGradient, Stop } from "react-native-svg";

import { AppText } from "@/components/app-text";
import { HeadingGlyphs } from "@/components/heading-glyphs";
import { KNIGHT_ASPECT, StreakKnight } from "@/features/puzzle/streak-knight";
import { dayStreakColors, playFonts, spacing } from "@/theme";

// What the streak screens share (the day streak, specs/024; the puzzle streak, specs/033): the knight with
// its light and sparks, the big count, the title between two lines and the coins of the card.

/** The title's size can only grow so much. */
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

/** The knight, bouncing in and floating, its mane waving; still with Reduce Motion. */
export function Knight({ width, still }: { width: number; still: boolean }) {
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
        <StreakKnight width={width} still={still} />
      </Animated.View>
    </View>
  );
}

/** The count in gold on an orange edge, popping when today's day is added. */
export function Count({ value, size, pop }: { value: number; size: number; pop: number }) {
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

/** "◆ TITLE ◆" between two lines, at the top of a streak screen. */
export function Eyebrow({ title, width }: { title: string; width: number }) {
  return (
    <View style={[styles.eyebrowRow, { width }]}>
      <View style={styles.line} />
      <View style={styles.diamond} />
      <AppText style={styles.eyebrow} numberOfLines={1} maxFontSizeMultiplier={MAX_FONT_SCALE} accessibilityRole="header">
        <HeadingGlyphs>{title}</HeadingGlyphs>
      </AppText>
      <View style={styles.diamond} />
      <View style={styles.line} />
    </View>
  );
}

/** done: a gold coin with a tick; now: a white coin with a flame in a gold ring, popping in; ahead: an empty purple coin. */
export type CoinState = "done" | "now" | "ahead";

/** A coin of a streak card: a day of the week, or a puzzle toward the next milestone. */
export function StreakCoinView({ state, size }: { state: CoinState; size: number }) {
  const icon = Math.round(size * 0.5);
  const round = { width: size, height: size, borderRadius: size / 2 };
  if (state === "done") {
    return (
      <View style={[styles.coin, styles.done, round]}>
        <SymbolView name={{ ios: "checkmark", android: "check" }} size={icon} weight="heavy" tintColor={dayStreakColors.tick} />
      </View>
    );
  }
  if (state === "now") {
    return (
      <Animated.View entering={ZoomIn.springify().damping(9)} style={[styles.coin, styles.today, round]}>
        <SymbolView name={{ ios: "flame.fill", android: "local_fire_department" }} size={icon} tintColor={dayStreakColors.flame} />
      </Animated.View>
    );
  }
  return <View style={[styles.coin, styles.empty, round]} />;
}

/** "···" in a coin's room: the puzzles between the coins and the goal. */
export function StreakGap({ size }: { size: number }) {
  const dot = Math.round(size * 0.16);
  return (
    <View style={[styles.coin, styles.gap, { width: size, height: size, gap: dot }]}>
      {[0, 1, 2].map((i) => (
        <View key={i} style={{ width: dot, height: dot, borderRadius: dot / 2, backgroundColor: dayStreakColors.eyebrow }} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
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
  count: { fontFamily: playFonts.heading, color: dayStreakColors.number, textAlign: "center", fontVariant: ["tabular-nums"] },
  countEdge: { position: "absolute", left: 0, right: 0, color: dayStreakColors.numberEdge },
  coin: { alignItems: "center", justifyContent: "center" },
  gap: { flexDirection: "row" },
  done: { backgroundColor: dayStreakColors.done, borderBottomWidth: 4, borderBottomColor: dayStreakColors.doneEdge },
  today: { backgroundColor: dayStreakColors.todayFace, borderWidth: 4, borderColor: dayStreakColors.todayRim },
  empty: { backgroundColor: dayStreakColors.empty },
});
