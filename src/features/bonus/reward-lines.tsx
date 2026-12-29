import { Image, type ImageSource } from "expo-image";
import { SymbolView } from "expo-symbols";
import { useTranslation } from "react-i18next";
import { StyleSheet, View } from "react-native";

import type { BonusReward } from "@/api/types";
import { AppText } from "@/components/app-text";
import { bonusColors, colors, playFonts, spacing } from "@/theme";

const BRUSH: ImageSource = require("../../../assets/icons/icon-art-pen.png");

/** "+15 brushes", and the x2 when there is one. */
export function RewardLines({ reward }: { reward: BonusReward }) {
  const { t } = useTranslation();
  return (
    <View style={styles.rewards}>
      <View style={styles.row}>
        <Image source={BRUSH} style={styles.brush} contentFit="contain" />
        <AppText style={styles.reward}>{t("common.coins", { count: reward.coins })}</AppText>
      </View>
      {reward.boost_minutes > 0 ? (
        <View style={styles.row}>
          <SymbolView name={{ ios: "bolt.fill", android: "bolt" }} size={26} tintColor={bonusColors.rim} />
          <AppText style={styles.reward}>{t("bonus.boost", { n: reward.multiplier, minutes: reward.boost_minutes })}</AppText>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  rewards: { gap: spacing.sm },
  row: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  brush: { width: 28, height: 28 },
  reward: { fontFamily: playFonts.bodyBold, fontSize: 19, lineHeight: 25, color: colors.text },
});
