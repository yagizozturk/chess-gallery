import * as Haptics from "expo-haptics";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { ScrollView, StyleSheet, useWindowDimensions, View } from "react-native";
import Animated, { FadeIn, FadeInUp, useReducedMotion } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import type { DayStreak as DayStreakData } from "@/api/types";
import { AppText } from "@/components/app-text";
import { weekDayStates, type WeekDayState } from "@/features/puzzle/day-streak-week";
import { PuzzleButton } from "@/features/puzzle/puzzle-ui";
import { Count, Eyebrow, Knight, StreakCoinView } from "@/features/puzzle/streak-parts";
import { colors, dayStreakColors, playFonts, spacing } from "@/theme";

// The day streak screen (specs/024-day-streak-screen): after the result of the day's first solve, once a
// day. "◆ DAILY STREAK ◆", the knight with a burning, waving mane among sparks (streak-knight.tsx), the
// count ticking up by today's solve, "day streak!", the week from Monday with today's flame lit, and Continue.

const MAX_CONTENT = 460;
const MIN_KNIGHT = 130;
const MAX_KNIGHT = 260;
/** When today's day is added: the count ticks and today's flame lights. */
const TICK_MS = 900;
const MAX_DAY = 46;
// The texts are big and their boxes fixed, so they may only grow so much.
const MAX_FONT_SCALE = 1.2;

type DayProps = { label: string; state: WeekDayState; size: number };

/** One day of the week: its name over a gold coin with a tick, today's flame, or an empty purple coin. */
function Day({ label, state, size }: DayProps) {
  const { t } = useTranslation();
  const a11y = state === "done" ? `${label}, ${t("puzzle.dayStreak.solved")}` : state === "today" ? `${label}, ${t("puzzle.dayStreak.today")}` : label;
  return (
    <View style={styles.day} accessible accessibilityLabel={a11y}>
      <AppText style={styles.dayName} numberOfLines={1} adjustsFontSizeToFit maxFontSizeMultiplier={MAX_FONT_SCALE}>
        {label}
      </AppText>
      <StreakCoinView state={state === "today" ? "now" : state === "done" ? "done" : "ahead"} size={size} />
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
      if (streak?.week[streak.today]) void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    }, TICK_MS);
    return () => clearTimeout(timeout);
  }, [ticked, visible]);

  if (!visible || !streak) return null;

  const contentWidth = Math.min(width - 2 * spacing.xl, MAX_CONTENT);
  const knight = Math.round(Math.max(MIN_KNIGHT, Math.min(MAX_KNIGHT, contentWidth * 0.55, height * 0.26)));
  const countSize = Math.round(Math.max(84, Math.min(132, height * 0.14)));
  const weekdays = t("puzzle.dayStreak.weekdays", { returnObjects: true }) as string[];
  const daySize = Math.min(MAX_DAY, Math.floor((contentWidth - 2 * spacing.md - 6 * spacing.sm) / 7));
  // Looked at again from Profile before today's solve: nothing to add, the streak is yesterday's.
  const adds = streak.week[streak.today] ?? false;
  const shown = ticked || !adds ? streak.count : Math.max(0, streak.count - 1);
  const days = weekDayStates(streak, ticked);

  return (
    <Animated.View entering={FadeIn.duration(250)} style={styles.screen} accessibilityViewIsModal>
      <ScrollView
        bounces={false}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.scroll, { paddingTop: insets.top + spacing.md, paddingBottom: insets.bottom + spacing.lg }]}
      >
        <Eyebrow title={t("puzzle.dayStreak.eyebrow")} width={contentWidth} />

        <View style={styles.hero}>
          <Knight width={knight} still={still} />
          <View style={styles.heading} accessible accessibilityLabel={t("puzzle.dayStreak.a11y", { count: streak.count })}>
            <Count value={shown} size={countSize} pop={ticked && adds && !still ? 1 : 0} />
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
  hero: { flexGrow: 1, alignItems: "center", justifyContent: "center", gap: spacing.xs },
  heading: { alignItems: "center" },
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
});
