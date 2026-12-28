import { Image, type ImageSource } from "expo-image";
import { SymbolView } from "expo-symbols";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { StyleSheet, View } from "react-native";

import { AppText } from "@/components/app-text";
import { colors, darkMapColors, playFonts, spacing } from "@/theme";

export const TOP_BAR_HEIGHT = 56;
const PILL = 42;
const ICON = 34;
/** The white pills' darker bottom edge. */
const EDGE = 3;
// The bar's height is fixed, so its numbers may only grow so much.
const MAX_FONT_SCALE = 1.3;

const STREAK_ICON: ImageSource = require("../../../assets/icons/icon-streak.png");
const COIN_ICON: ImageSource = require("../../../assets/icons/icon-art-pen.png");

type TopBarProps = {
  coins: number;
  cleanStreak: number;
  /** On the left: the title over the map, the back button over the puzzle. */
  leading?: ReactNode;
  /** Offline solves wait for the sync (specs/030-offline-play): the numbers are not final, a clock says so. */
  pending?: boolean;
};

/** Above the map and the puzzle, on the right: the clean-solve streak (a flame), then the coin balance (a brush). */
export function TopBar({ coins, cleanStreak, leading, pending = false }: TopBarProps) {
  const { t } = useTranslation();
  const suffix = pending ? ` · ${t("offline.pending")}` : "";
  return (
    <View style={styles.bar}>
      {leading ? <View style={styles.leading}>{leading}</View> : null}
      <Pill label={t("map.statStreak", { count: cleanStreak }) + suffix} icon={STREAK_ICON} value={cleanStreak} pending={pending} />
      <Pill label={t("map.statCoins", { count: coins }) + suffix} icon={COIN_ICON} value={coins} pending={pending} />
    </View>
  );
}

function Pill({ label, icon, value, pending }: { label: string; icon: ImageSource; value: number; pending: boolean }) {
  return (
    <View style={styles.pill} accessible accessibilityLabel={label}>
      <Image source={icon} style={styles.icon} contentFit="contain" />
      <AppText style={styles.value} maxFontSizeMultiplier={MAX_FONT_SCALE}>
        {value}
      </AppText>
      {pending ? (
        <View style={styles.pending}>
          <SymbolView name={{ ios: "clock.fill", android: "schedule" }} size={12} tintColor={colors.onYellow} />
        </View>
      ) : null}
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
  pending: {
    position: "absolute",
    top: -4,
    right: -4,
    width: 20,
    height: 20,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.yellow,
    borderWidth: 2,
    borderColor: darkMapColors.background,
  },
  value: { fontFamily: playFonts.bodyBold, fontSize: 20, lineHeight: 24, color: darkMapColors.buttonText, fontVariant: ["tabular-nums"] },
});
