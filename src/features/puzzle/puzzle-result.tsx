import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { ScrollView, StyleSheet, View } from "react-native";
import Animated, { FadeIn, FadeInUp, ZoomIn } from "react-native-reanimated";

import type { SaveAttemptResult } from "@/api/types";
import { AppText } from "@/components/app-text";
import { Rosette } from "@/features/map/art";
import { PuzzleButton } from "@/features/puzzle/puzzle-ui";
import { playFonts, puzzleColors, radius, spacing } from "@/theme";

const ROW_STAGGER_MS = 140;
const COUNT_MS = 650;

type Row = { key: string; label: string; value: string; count?: number; strong?: boolean };

/** A number that counts up from 0 once its row appears. */
function CountUp({ to, delay, prefix = "" }: { to: number; delay: number; prefix?: string }) {
  const [value, setValue] = useState(0);

  useEffect(() => {
    let frame = 0;
    let startedAt = 0;
    const timeout = setTimeout(() => {
      const step = (now: number) => {
        if (!startedAt) startedAt = now;
        const progress = Math.min(1, (now - startedAt) / COUNT_MS);
        setValue(Math.round(to * (1 - Math.pow(1 - progress, 3))));
        if (progress < 1) frame = requestAnimationFrame(step);
      };
      frame = requestAnimationFrame(step);
    }, delay);
    return () => {
      clearTimeout(timeout);
      cancelAnimationFrame(frame);
    };
  }, [delay, to]);

  return (
    <>
      {prefix}
      {value}
    </>
  );
}

function multiplier(value: number): string {
  return `×${value.toFixed(2)}`;
}

type PuzzleResultProps = {
  result: SaveAttemptResult;
  step: number;
  total: number;
  onContinue: () => void;
};

/** After a solve, on the puzzle screen's dark wall: the coin breakdown counting up, the rating change, achievements, Continue. */
export function PuzzleResult({ result, step, total, onContinue }: PuzzleResultProps) {
  const { t } = useTranslation();
  const { coins } = result;
  const breakdown = coins.breakdown;

  const rows: Row[] = [];
  if (breakdown) {
    rows.push(
      { key: "base", label: t("puzzle.result.base"), value: String(breakdown.base) },
      { key: "difficulty", label: t("puzzle.result.difficulty"), value: multiplier(breakdown.difficulty) },
      { key: "accuracy", label: t("puzzle.result.accuracy"), value: t("puzzle.result.percent", { value: Math.round(breakdown.accuracy) }) },
      { key: "time", label: t("puzzle.result.time"), value: multiplier(breakdown.time) },
      { key: "streak", label: t("puzzle.result.streak"), value: multiplier(breakdown.streak) },
      { key: "puzzle", label: t("puzzle.result.puzzle"), value: "", count: coins.puzzle, strong: true },
    );
  }
  if (coins.final_bonus > 0) {
    rows.push({ key: "final", label: t("puzzle.result.finalBonus"), value: "", count: coins.final_bonus, strong: true });
  }
  if (coins.full_collection > 0) {
    rows.push({ key: "collection", label: t("puzzle.result.fullCollection"), value: "", count: coins.full_collection, strong: true });
  }
  if (coins.achievements > 0) {
    rows.push({ key: "achievements", label: t("puzzle.result.achievements"), value: "", count: coins.achievements, strong: true });
  }
  const totalDelay = (rows.length + 1) * ROW_STAGGER_MS;

  const delta = result.rating_delta === null ? null : Math.round(result.rating_delta);
  const ratingAfter = result.rating_after === null ? null : Math.round(result.rating_after);

  return (
    <View style={styles.root}>
      <ScrollView contentContainerStyle={styles.content}>
        <Animated.View entering={ZoomIn.springify().damping(14)} style={styles.rosette}>
          <Rosette size={76} />
        </Animated.View>
        <AppText style={[styles.title, !result.clean && styles.titleAssisted]}>
          {t(result.clean ? "puzzle.result.title" : "puzzle.result.titleAssisted")}
        </AppText>
        <AppText style={styles.subtitle}>
          {t("puzzle.result.subtitle", { n: step, total })}
        </AppText>

        <View style={styles.card}>
          <AppText style={styles.cardTitle}>{t("puzzle.result.coinsTitle")}</AppText>
          {rows.length === 0 ? (
            <AppText style={styles.note}>
              {t("puzzle.result.noCoins")}
            </AppText>
          ) : (
            rows.map((row, index) => (
              <Animated.View
                key={row.key}
                entering={FadeInUp.delay(index * ROW_STAGGER_MS).duration(300)}
                style={[styles.row, row.key === "puzzle" && styles.rowDivider]}
              >
                <AppText style={[styles.rowLabel, row.strong && styles.rowStrong]}>{row.label}</AppText>
                <AppText style={[styles.rowValue, row.strong && styles.rowStrong]}>
                  {row.count !== undefined ? <CountUp to={row.count} delay={index * ROW_STAGGER_MS} prefix="+" /> : row.value}
                </AppText>
              </Animated.View>
            ))
          )}
          {rows.length > 0 ? (
            <Animated.View entering={FadeInUp.delay(totalDelay).duration(300)} style={[styles.row, styles.totalRow]}>
              <AppText style={styles.totalLabel}>{t("puzzle.result.total")}</AppText>
              <AppText style={styles.totalValue}>
                <CountUp to={coins.total} delay={totalDelay} />
              </AppText>
            </Animated.View>
          ) : null}
        </View>

        <Animated.View entering={FadeIn.delay(totalDelay + 200)} style={styles.card}>
          <AppText style={styles.cardTitle}>{t("puzzle.result.rating")}</AppText>
          {result.rated && delta !== null && ratingAfter !== null ? (
            <View style={styles.ratingLine}>
              <AppText style={styles.ratingValue}>{ratingAfter}</AppText>
              <AppText style={[styles.ratingDelta, { color: delta >= 0 ? puzzleColors.correct : puzzleColors.wrong }]}>
                {delta >= 0 ? `+${delta}` : `−${Math.abs(delta)}`}
              </AppText>
            </View>
          ) : (
            <AppText style={styles.note}>
              {t("puzzle.result.ratingUnrated")}
            </AppText>
          )}
        </Animated.View>

        {result.achievements.length > 0 ? (
          <Animated.View entering={ZoomIn.delay(totalDelay + 400)} style={[styles.card, styles.achievements]}>
            {result.achievements.map((slug) => (
              <View key={slug} style={styles.achievement}>
                <Rosette size={32} />
                <AppText style={styles.achievementName}>
                  {t(`achievements.${slug}` as "achievements.full_collection", { defaultValue: slug })}
                </AppText>
              </View>
            ))}
          </Animated.View>
        ) : null}

        {result.revealed_tile_index !== null ? (
          <AppText style={styles.tileNote}>
            {t("puzzle.result.tileOpened")}
          </AppText>
        ) : null}
      </ScrollView>
      <View style={styles.footer}>
        <PuzzleButton title={t("puzzle.result.continue")} onPress={onContinue} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { alignItems: "center", padding: spacing.xl, paddingTop: spacing.xxl, gap: spacing.md },
  rosette: { marginBottom: spacing.xs },
  title: { fontFamily: playFonts.heading, fontSize: 36, lineHeight: 42, color: puzzleColors.text, textAlign: "center" },
  // The longer "solved with help" line.
  titleAssisted: { fontSize: 28, lineHeight: 34 },
  subtitle: { fontFamily: playFonts.bodyBold, fontSize: 17, lineHeight: 22, color: puzzleColors.meta, marginTop: -spacing.sm },
  card: {
    alignSelf: "stretch",
    backgroundColor: puzzleColors.card,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: puzzleColors.cardBorder,
    padding: spacing.lg,
    gap: spacing.sm,
  },
  cardTitle: { fontFamily: playFonts.bodyBold, fontSize: 13, lineHeight: 16, letterSpacing: 1.4, textTransform: "uppercase", color: puzzleColors.meta },
  row: { flexDirection: "row", justifyContent: "space-between", alignItems: "baseline" },
  rowDivider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: puzzleColors.cardBorder, paddingTop: spacing.sm },
  rowLabel: { fontFamily: playFonts.body, fontSize: 16, color: puzzleColors.meta },
  rowValue: { fontFamily: playFonts.body, fontSize: 16, color: puzzleColors.text, fontVariant: ["tabular-nums"] },
  rowStrong: { fontFamily: playFonts.bodyBold, color: puzzleColors.text },
  totalRow: { borderTopWidth: 1, borderTopColor: puzzleColors.divider, paddingTop: spacing.sm, marginTop: spacing.xs },
  totalLabel: { fontFamily: playFonts.heading, fontSize: 24, lineHeight: 30, color: puzzleColors.text },
  totalValue: { fontFamily: playFonts.heading, fontSize: 30, lineHeight: 36, color: puzzleColors.metaIcon, fontVariant: ["tabular-nums"] },
  note: { fontFamily: playFonts.body, fontSize: 15, lineHeight: 20, color: puzzleColors.meta },
  ratingLine: { flexDirection: "row", alignItems: "baseline", gap: spacing.md },
  ratingValue: { fontFamily: playFonts.heading, fontSize: 30, lineHeight: 36, color: puzzleColors.text, fontVariant: ["tabular-nums"] },
  ratingDelta: { fontFamily: playFonts.bodyBold, fontSize: 20, fontVariant: ["tabular-nums"] },
  achievements: { gap: spacing.md },
  achievement: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  achievementName: { fontFamily: playFonts.bodyBold, fontSize: 18, color: puzzleColors.text },
  tileNote: { fontFamily: playFonts.bodyBold, fontSize: 15, color: puzzleColors.metaIcon, textAlign: "center" },
  footer: { padding: spacing.xl, paddingTop: spacing.sm },
});
