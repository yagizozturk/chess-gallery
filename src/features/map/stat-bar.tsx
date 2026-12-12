import { useTranslation } from "react-i18next";
import { StyleSheet, View } from "react-native";
import Svg, { Circle, Path } from "react-native-svg";

import { AppText } from "@/components/app-text";
import { spacing, statColors } from "@/theme";

export const STAT_BAR_HEIGHT = 48;
const ICON = 26;
// The bar's height is fixed, so its numbers may only grow so much.
const MAX_FONT_SCALE = 1.3;

type StatBarProps = { coins: number; cleanStreak: number };

/** Above the map: the coin balance and the clean-solve streak. */
export function StatBar({ coins, cleanStreak }: StatBarProps) {
  const { t } = useTranslation();
  const streak = cleanStreak > 0 ? statColors.streak : statColors.idle;
  return (
    <View style={styles.bar}>
      <View style={styles.stat} accessible accessibilityLabel={t("map.statCoins", { count: coins })}>
        <CoinGlyph />
        <AppText style={[styles.value, { color: statColors.coin.text }]} maxFontSizeMultiplier={MAX_FONT_SCALE}>
          {coins}
        </AppText>
      </View>
      <View style={styles.stat} accessible accessibilityLabel={t("map.statStreak", { count: cleanStreak })}>
        <FlameGlyph fill={streak.fill} edge={streak.edge} />
        <AppText style={[styles.value, { color: streak.text }]} maxFontSizeMultiplier={MAX_FONT_SCALE}>
          {cleanStreak}
        </AppText>
      </View>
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

const styles = StyleSheet.create({
  bar: {
    height: STAT_BAR_HEIGHT,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "flex-end",
    gap: spacing.xl,
    paddingHorizontal: spacing.xl,
  },
  stat: { flexDirection: "row", alignItems: "center", gap: 6 },
  value: { fontSize: 18, lineHeight: 24, fontWeight: "800", fontVariant: ["tabular-nums"] },
});
