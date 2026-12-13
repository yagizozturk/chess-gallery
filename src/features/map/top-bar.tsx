import { router } from "expo-router";
import Settings from "lucide-react-native/icons/settings";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, StyleSheet, View } from "react-native";
import Svg, { Circle, Path } from "react-native-svg";

import { AppText } from "@/components/app-text";
import { darkMapColors, spacing, statColors } from "@/theme";

export const TOP_BAR_HEIGHT = 56;
const BUTTON = 44;
const ICON = 24;
/** The white buttons' darker bottom edge. */
const EDGE = 3;
// The bar's height is fixed, so its numbers may only grow so much.
const MAX_FONT_SCALE = 1.3;

type TopBarProps = { coins: number; cleanStreak: number };

/** Above the map: empty on the left; on the right the coin balance, the clean-solve streak and settings. */
export function TopBar({ coins, cleanStreak }: TopBarProps) {
  const { t } = useTranslation();
  const streak = cleanStreak > 0 ? statColors.streak : statColors.idle;
  return (
    <View style={styles.bar}>
      <Pill label={t("map.statCoins", { count: coins })} icon={<CoinGlyph />} value={coins} />
      <Pill label={t("map.statStreak", { count: cleanStreak })} icon={<FlameGlyph fill={streak.fill} edge={streak.edge} />} value={cleanStreak} />
      <Pressable
        onPress={() => router.push("/settings")}
        accessibilityRole="button"
        accessibilityLabel={t("profile.settings")}
        hitSlop={6}
        style={({ pressed }) => [styles.round, pressed && styles.pressed]}
      >
        <Settings size={ICON} strokeWidth={2.6} color={darkMapColors.buttonIcon} />
      </Pressable>
    </View>
  );
}

function Pill({ label, icon, value }: { label: string; icon: ReactNode; value: number }) {
  return (
    <View style={styles.pill} accessible accessibilityLabel={label}>
      {icon}
      <AppText style={styles.value} maxFontSizeMultiplier={MAX_FONT_SCALE}>
        {value}
      </AppText>
    </View>
  );
}

function CoinGlyph() {
  const { fill, edge, shine } = statColors.coin;
  return (
    <Svg width={ICON} height={ICON} viewBox="0 0 24 24">
      <Circle cx={12} cy={13} r={10} fill={edge} />
      <Circle cx={12} cy={11} r={10} fill={fill} />
      <Circle cx={12} cy={11} r={6.5} fill="none" stroke={edge} strokeWidth={1.6} />
      <Path d="M7.2 7.4a6.5 6.5 0 0 1 3.4-2.7" stroke={shine} strokeWidth={1.8} strokeLinecap="round" fill="none" />
    </Svg>
  );
}

function FlameGlyph({ fill, edge }: { fill: string; edge: string }) {
  return (
    <Svg width={ICON} height={ICON} viewBox="0 0 24 24">
      <Path
        d="M12 23c-4.7 0-8-3.1-8-7.5 0-3.3 1.9-5.6 3.6-7.6.6-.7 1.6-.4 1.7.5.1 1 .5 1.9 1.2 2.5C10.8 7.2 12.4 3.9 14.6 1.6c.5-.5 1.4-.3 1.6.4.6 2.1 1.8 3.8 2.9 5.4C19.2 9.3 20 11.3 20 15.5 20 19.9 16.7 23 12 23Z"
        fill={fill}
        stroke={edge}
        strokeWidth={1.2}
        strokeLinejoin="round"
      />
      <Path d="M12 21c-2 0-3.4-1.3-3.4-3.2 0-1.6 1-2.8 2.2-4 .5-.5 1.3-.3 1.5.4.3.9.9 1.4 1.5 1.8.9.6 1.6 1.5 1.6 2.6 0 1.4-1.4 2.4-3.4 2.4Z" fill="#FFFFFF" opacity={0.55} />
    </Svg>
  );
}

const white = {
  height: BUTTON,
  backgroundColor: darkMapColors.button,
  borderBottomWidth: EDGE,
  borderBottomColor: darkMapColors.buttonEdge,
  alignItems: "center",
  justifyContent: "center",
} as const;

const styles = StyleSheet.create({
  bar: {
    height: TOP_BAR_HEIGHT,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "flex-end",
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
  },
  pill: { ...white, flexDirection: "row", gap: 6, paddingHorizontal: spacing.md, borderRadius: BUTTON / 2 },
  round: { ...white, width: BUTTON, borderRadius: BUTTON / 2 },
  value: { fontSize: 17, lineHeight: 22, fontWeight: "800", color: darkMapColors.buttonText, fontVariant: ["tabular-nums"] },
  pressed: { transform: [{ scale: 0.95 }] },
});
