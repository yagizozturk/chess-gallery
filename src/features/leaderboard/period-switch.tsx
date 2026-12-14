import { useTranslation } from "react-i18next";
import { Pressable, StyleSheet, View } from "react-native";

import type { LeaderboardPeriod } from "@/api/types";
import { AppText } from "@/components/app-text";
import { CARD_EDGE } from "@/components/card";
import { colors, playFonts } from "@/theme";

const HEIGHT = 54;
const EDGE = 4;
const PERIODS: { period: LeaderboardPeriod; label: "leaderboard.weekly" | "leaderboard.allTime" }[] = [
  { period: "weekly", label: "leaderboard.weekly" },
  { period: "all_time", label: "leaderboard.allTime" },
];

/** Weekly | All Time: a dark track, the chosen board on a raised violet half. */
export function PeriodSwitch({ value, onChange }: { value: LeaderboardPeriod; onChange: (period: LeaderboardPeriod) => void }) {
  const { t } = useTranslation();
  return (
    <View style={styles.track} role="tablist">
      {PERIODS.map(({ period, label }) => {
        const selected = period === value;
        return (
          <Pressable
            key={period}
            role="tab"
            accessibilityState={{ selected }}
            onPress={() => onChange(period)}
            style={[styles.option, selected && styles.selected]}
          >
            <AppText style={[styles.label, selected && styles.selectedLabel]} numberOfLines={1} maxFontSizeMultiplier={1.2}>
              {t(label)}
            </AppText>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    height: HEIGHT,
    flexDirection: "row",
    padding: 4,
    borderRadius: HEIGHT / 2,
    borderWidth: 1.5,
    borderColor: colors.border,
    borderBottomWidth: CARD_EDGE,
    borderBottomColor: colors.cardEdge,
    backgroundColor: colors.surfaceSunken,
  },
  option: { flex: 1, alignItems: "center", justifyContent: "center", borderRadius: HEIGHT / 2 },
  selected: { backgroundColor: colors.violet, borderBottomWidth: EDGE, borderBottomColor: colors.violetEdge },
  label: { fontFamily: playFonts.heading, fontSize: 20, color: colors.accent },
  selectedLabel: { color: colors.text },
});
