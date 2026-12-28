import { SymbolView } from "expo-symbols";
import { useTranslation } from "react-i18next";
import { StyleSheet, View } from "react-native";
import Animated, { interpolateColor, type SharedValue, useAnimatedStyle } from "react-native-reanimated";

import { AppText } from "@/components/app-text";
import { type QuietSolve, type SolveMark, type SolveMarks, STREAK_FULL } from "@/features/puzzle/result-notes";
import { colors, playFonts, spacing, tubeColors } from "@/theme";

// Under the tube (specs/035-title-bar): what the player did fully and what was left, as three thin bars and no
// points. A full one turns gold and gets a tick. All three full is a masterpiece (masterpiece-seal.tsx).

const ROW = 24;
const BAR = 10;
const TICK = 20;
const MAX_FONT_SCALE = 1.15;

export const MARKS_HEIGHT = 3 * ROW + 2 * spacing.xs;

type SolveMarksViewProps = {
  solve: SolveMarks;
  /** 0 to 3: each mark fills in its turn. */
  progress: SharedValue<number>;
  hints: number;
  mistakes: number;
  /** "16s" */
  time: string;
};

export function SolveMarksView({ solve, progress, hints, mistakes, time }: SolveMarksViewProps) {
  const { t } = useTranslation();
  const note = (mark: SolveMark): string => {
    switch (mark.kind) {
      case "clean":
        // A loss with no wrong move this time was made on an earlier visit.
        if (solve.dim) return t("puzzle.result.marks.mistakes", { count: Math.max(1, mistakes) });
        return hints > 0 ? t("puzzle.result.marks.hints", { count: hints }) : t("puzzle.result.marks.flawless");
      case "speed":
        return time;
      case "streak":
        return `${solve.streak}/${STREAK_FULL}`;
    }
  };
  return (
    <View style={[styles.marks, solve.dim && styles.dim]}>
      {solve.marks.map((mark, index) => (
        <Row key={mark.kind} fill={mark.fill} index={index} progress={progress} label={t(`puzzle.result.marks.${mark.kind}`)} note={note(mark)} />
      ))}
    </View>
  );
}

/**
 * A replay (or a puzzle that already cost brushes) solved: the accuracy as a bar, the time, and a line saying
 * it earns nothing, in the room of the three bars.
 */
export function QuietMarksView({ quiet, progress, time }: { quiet: QuietSolve; progress: SharedValue<number>; time: string }) {
  const { t } = useTranslation();
  return (
    <View style={styles.marks}>
      <Row
        fill={quiet.accuracy}
        index={0}
        progress={progress}
        label={t("puzzle.result.marks.accuracy")}
        note={t("puzzle.result.marks.percent", { value: Math.round(quiet.accuracy * 100) })}
      />
      <View style={styles.row} accessible accessibilityLabel={`${t("puzzle.result.marks.time")}: ${time}`}>
        <AppText style={styles.label} numberOfLines={1} adjustsFontSizeToFit maxFontSizeMultiplier={MAX_FONT_SCALE}>
          {t("puzzle.result.marks.time")}
        </AppText>
        <View style={styles.middle} />
        <AppText style={styles.note} numberOfLines={1} adjustsFontSizeToFit maxFontSizeMultiplier={MAX_FONT_SCALE}>
          {time}
        </AppText>
      </View>
      <View style={styles.row}>
        <AppText style={styles.nothing} numberOfLines={1} adjustsFontSizeToFit maxFontSizeMultiplier={MAX_FONT_SCALE}>
          {t(`puzzle.result.marks.${quiet.reason}`)}
        </AppText>
      </View>
    </View>
  );
}

type RowProps = { fill: number; index: number; progress: SharedValue<number>; label: string; note: string };

function Row({ fill, index, progress, label, note }: RowProps) {
  const { t } = useTranslation();
  const full = fill === 1;
  const bar = useAnimatedStyle(() => {
    const turn = Math.min(1, Math.max(0, progress.value - index));
    return {
      width: `${turn * fill * 100}%`,
      backgroundColor: full ? interpolateColor(turn, [0.7, 1], [tubeColors.mark, tubeColors.gold]) : tubeColors.mark,
    };
  });
  const tick = useAnimatedStyle(() => {
    const turn = Math.min(1, Math.max(0, (progress.value - index - 0.7) / 0.3));
    return { opacity: turn, transform: [{ scale: 0.4 + 0.6 * turn }] };
  });
  return (
    <View style={styles.row} accessible accessibilityLabel={`${label}: ${note}${full ? `, ${t("puzzle.result.marks.full")}` : ""}`}>
      <AppText style={styles.label} numberOfLines={1} adjustsFontSizeToFit maxFontSizeMultiplier={MAX_FONT_SCALE}>
        {label}
      </AppText>
      <View style={styles.middle}>
        <View style={styles.track}>
          <Animated.View style={[styles.fill, bar]} />
        </View>
        {full ? (
          <Animated.View style={[styles.tick, tick]}>
            <SymbolView name={{ ios: "checkmark", android: "check" }} size={11} weight="heavy" tintColor={tubeColors.sealText} />
          </Animated.View>
        ) : null}
      </View>
      <AppText style={[styles.note, full && styles.noteFull]} numberOfLines={1} adjustsFontSizeToFit maxFontSizeMultiplier={MAX_FONT_SCALE}>
        {note}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  marks: { alignSelf: "stretch", gap: spacing.xs },
  dim: { opacity: 0.65 },
  row: { flexDirection: "row", alignItems: "center", gap: spacing.md, height: ROW },
  label: { width: 58, fontFamily: playFonts.bodyBold, fontSize: 16, lineHeight: 22, color: colors.text },
  middle: { flex: 1, height: TICK, justifyContent: "center" },
  track: { height: BAR, borderRadius: BAR / 2, overflow: "hidden", backgroundColor: tubeColors.markTrack },
  fill: { height: BAR, borderRadius: BAR / 2 },
  // On the bar's end.
  tick: {
    position: "absolute",
    right: -2,
    width: TICK,
    height: TICK,
    borderRadius: TICK / 2,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: tubeColors.gold,
    borderWidth: 2,
    borderColor: tubeColors.goldLight,
  },
  note: { width: 78, fontFamily: playFonts.bodyBold, fontSize: 16, lineHeight: 22, color: colors.textMuted, textAlign: "right", fontVariant: ["tabular-nums"] },
  noteFull: { color: tubeColors.gold },
  nothing: { flex: 1, fontFamily: playFonts.bodyBold, fontSize: 16, lineHeight: 22, color: colors.accent, textAlign: "center" },
});
