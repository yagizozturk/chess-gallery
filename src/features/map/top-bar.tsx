import { Image, type ImageSource } from "expo-image";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { StyleSheet, View } from "react-native";

import { AppText } from "@/components/app-text";
import { darkMapColors, playFonts, spacing } from "@/theme";

export const TOP_BAR_HEIGHT = 56;
const PILL = 42;
const ICON = 34;
/** The white pills' darker bottom edge. */
const EDGE = 3;
// The bar's height is fixed, so its numbers may only grow so much.
const MAX_FONT_SCALE = 1.3;

const STREAK_ICON: ImageSource = require("../../../assets/icons/icon-streak.png");
const COIN_ICON: ImageSource = require("../../../assets/icons/icon-art-pen.png");

type TopBarProps = { coins: number; cleanStreak: number; /** On the left (the puzzle screen's back button). */ leading?: ReactNode };

/** Above the map and the puzzle, on the right: the clean-solve streak (a flame), then the coin balance (a brush). */
export function TopBar({ coins, cleanStreak, leading }: TopBarProps) {
  const { t } = useTranslation();
  return (
    <View style={styles.bar}>
      {leading ? <View style={styles.leading}>{leading}</View> : null}
      <Pill label={t("map.statStreak", { count: cleanStreak })} icon={STREAK_ICON} value={cleanStreak} />
      <Pill label={t("map.statCoins", { count: coins })} icon={COIN_ICON} value={coins} />
    </View>
  );
}

function Pill({ label, icon, value }: { label: string; icon: ImageSource; value: number }) {
  return (
    <View style={styles.pill} accessible accessibilityLabel={label}>
      <Image source={icon} style={styles.icon} contentFit="contain" />
      <AppText style={styles.value} maxFontSizeMultiplier={MAX_FONT_SCALE}>
        {value}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    height: TOP_BAR_HEIGHT,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "flex-end",
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
  },
  leading: { flex: 1, alignItems: "flex-start" },
  pill: {
    height: PILL,
    minWidth: 76,
    flexDirection: "row",
    alignItems: "center",
    gap: 2,
    paddingLeft: 6,
    paddingRight: spacing.lg,
    borderRadius: PILL / 2,
    backgroundColor: darkMapColors.button,
    borderBottomWidth: EDGE,
    borderBottomColor: darkMapColors.buttonEdge,
  },
  icon: { width: ICON, height: ICON },
  value: { fontFamily: playFonts.bodyBold, fontSize: 20, lineHeight: 24, color: darkMapColors.buttonText, fontVariant: ["tabular-nums"] },
});
