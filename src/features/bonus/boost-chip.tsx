import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { StyleSheet, View } from "react-native";

import type { Boost } from "@/api/types";
import { AppText } from "@/components/app-text";
import { boostLeftMs, formatCountdown } from "@/features/bonus/boost";
import { bonusColors, colors, playFonts, spacing } from "@/theme";

const MAX_FONT_SCALE = 1.3;

/** The running x2 on the map, "x2 14:32", counting down; nothing once it is over (specs/036-bonus-games). */
export function BoostChip({ boost, fetchedAt }: { boost: Boost | null | undefined; fetchedAt: number }) {
  const { t } = useTranslation();
  const [now, setNow] = useState(() => Date.now());
  // A journey fetched since the last tick is newer than `now`.
  const left = boostLeftMs(boost, fetchedAt, Math.max(now, fetchedAt));

  useEffect(() => {
    if (!boost) return;
    const tick = () => {
      const at = Date.now();
      setNow(at);
      if (boostLeftMs(boost, fetchedAt, at) === 0) clearInterval(timer);
    };
    const timer = setInterval(tick, 1000);
    tick();
    return () => clearInterval(timer);
  }, [boost, fetchedAt]);

  if (!boost || left === 0) return null;
  const time = formatCountdown(left);
  return (
    <View
      style={styles.chip}
      accessible
      accessibilityRole="timer"
      accessibilityLabel={t("bonus.boostLeft", { n: boost.multiplier, time })}
    >
      <AppText style={styles.multiplier} maxFontSizeMultiplier={MAX_FONT_SCALE}>
        {t("bonus.times", { n: boost.multiplier })}
      </AppText>
      <AppText style={styles.time} maxFontSizeMultiplier={MAX_FONT_SCALE}>
        {time}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  chip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: spacing.md,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: bonusColors.boost,
    borderBottomWidth: 3,
    borderBottomColor: bonusColors.boostEdge,
  },
  multiplier: { fontFamily: playFonts.heading, fontSize: 19, lineHeight: 24, color: bonusColors.boostText },
  time: { fontFamily: playFonts.bodyBold, fontSize: 16, lineHeight: 22, color: colors.text, fontVariant: ["tabular-nums"] },
});
