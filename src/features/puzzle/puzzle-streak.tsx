import * as Haptics from "expo-haptics";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { ScrollView, StyleSheet, useWindowDimensions, View } from "react-native";
import Animated, { FadeIn, FadeInUp, useReducedMotion } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { AppText } from "@/components/app-text";
import { streakCoins } from "@/features/puzzle/puzzle-streak-goal";
import { PuzzleButton } from "@/features/puzzle/puzzle-ui";
import { Count, Eyebrow, Knight, StreakCoinView, StreakGap } from "@/features/puzzle/streak-parts";
import { colors, dayStreakColors, playFonts, spacing } from "@/theme";

// The puzzle streak screen (specs/033-puzzle-streak-screen): after the result of a clean first solve that
// takes the clean streak to a milestone (puzzle-streak-goal.ts). Like the day streak screen: "◆ PUZZLE
// STREAK ◆", the knight, the count ticking up by this solve, "in a row, no mistakes!", a card of coins
// toward the next milestone, the best streak, and Continue.

const MAX_CONTENT = 460;
const MIN_KNIGHT = 130;
const MAX_KNIGHT = 260;
/** When this solve is added: the count ticks and its coin lights. */
const TICK_MS = 900;
const MAX_COIN = 34;
const MAX_FONT_SCALE = 1.2;

type PuzzleStreakProps = {
  visible: boolean;
  /** The clean streak this solve reached, and the best one (this one included). */
  streak: { current: number; best: number } | null;
  onContinue: () => void;
};

/**
 * The full screen after the result, over it (the puzzle screen's last child). Only Continue or Android
 * back (handled by the puzzle screen) take it away.
 */
export function PuzzleStreakScreen({ visible, streak, onContinue }: PuzzleStreakProps) {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const still = useReducedMotion();
  // This solve comes in after a moment: the count ticks from the streak before it and its coin lights.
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
  const { goal, left, coins } = streakCoins(streak.current, ticked);
  const coinSize = Math.min(MAX_COIN, Math.floor((contentWidth - 2 * spacing.md - (coins.length - 1) * spacing.xs) / coins.length));
  const shown = ticked ? streak.current : Math.max(0, streak.current - 1);
  const best = streak.best <= streak.current ? t("puzzle.puzzleStreak.bestNew") : t("puzzle.puzzleStreak.best", { best: streak.best });

  return (
    <Animated.View entering={FadeIn.duration(250)} style={styles.screen} accessibilityViewIsModal>
      <ScrollView
        bounces={false}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.scroll, { paddingTop: insets.top + spacing.md, paddingBottom: insets.bottom + spacing.lg }]}
      >
        <Eyebrow title={t("puzzle.puzzleStreak.eyebrow")} width={contentWidth} />

        <View style={styles.hero}>
          <Knight width={knight} still={still} />
          <View style={styles.heading} accessible accessibilityLabel={t("puzzle.puzzleStreak.a11y", { count: streak.current })}>
            <Count value={shown} size={countSize} pop={ticked && !still ? 1 : 0} />
            <Animated.View entering={FadeInUp.delay(250).duration(300)}>
              <AppText style={styles.inRow} numberOfLines={1} adjustsFontSizeToFit maxFontSizeMultiplier={MAX_FONT_SCALE}>
                {t("puzzle.puzzleStreak.inRow")}
              </AppText>
            </Animated.View>
          </View>
        </View>

        <Animated.View
          entering={FadeInUp.delay(400).duration(300)}
          style={[styles.card, { width: contentWidth }]}
          accessible
          accessibilityLabel={t("puzzle.puzzleStreak.toGoal", { count: left, goal })}
        >
          <View style={styles.coins}>
            {coins.map((state, index) =>
              state === "gap" ? (
                <StreakGap key={index} size={coinSize} />
              ) : (
                <StreakCoinView key={index} state={state} size={coinSize} />
              ),
            )}
          </View>
          <AppText style={styles.goal} numberOfLines={1} adjustsFontSizeToFit maxFontSizeMultiplier={MAX_FONT_SCALE}>
            {t("puzzle.puzzleStreak.toGoal", { count: left, goal })}
          </AppText>
        </Animated.View>

        <Animated.View entering={FadeInUp.delay(500).duration(300)}>
          <AppText style={styles.best} numberOfLines={1} maxFontSizeMultiplier={MAX_FONT_SCALE}>
            {best}
          </AppText>
        </Animated.View>

        <Animated.View entering={FadeInUp.delay(600).duration(300)} style={{ width: contentWidth }}>
          <PuzzleButton title={t("puzzle.puzzleStreak.continue")} onPress={onContinue} />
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
  inRow: { fontFamily: playFonts.heading, fontSize: 40, lineHeight: 48, color: dayStreakColors.days, textAlign: "center", marginTop: -spacing.xs },
  card: {
    alignItems: "center",
    gap: spacing.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    borderRadius: 28,
    borderWidth: 2,
    borderColor: dayStreakColors.weekRim,
    backgroundColor: dayStreakColors.week,
  },
  coins: { flexDirection: "row", justifyContent: "center", gap: spacing.xs },
  goal: { fontFamily: playFonts.heading, fontSize: 20, lineHeight: 26, color: dayStreakColors.eyebrow, textAlign: "center" },
  best: { fontFamily: playFonts.bodyBold, fontSize: 18, lineHeight: 24, color: colors.textMuted, textAlign: "center" },
});
