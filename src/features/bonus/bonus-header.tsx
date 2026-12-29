import { useTranslation } from "react-i18next";
import { StyleSheet, View } from "react-native";

import { AppText } from "@/components/app-text";
import { Chunky } from "@/components/chunky";
import { colors, playFonts, spacing } from "@/theme";

const HEIGHT = 64;
const SIDE = 84;
// The header's height is fixed, so its text may only grow so much.
const MAX_FONT_SCALE = 1.3;

/**
 * The top of every bonus screen (specs/036-bonus-games): what is being played, and Skip. Skip asks nothing
 * and costs nothing: it goes back to the map, and the wheel stays open.
 */
export function BonusHeader({ title, onSkip }: { title: string; onSkip: () => void }) {
  const { t } = useTranslation();
  return (
    <View style={styles.bar}>
      {/* Balances Skip, so the title stays in the middle. */}
      <View style={styles.side} />
      <AppText variant="title" style={styles.title} numberOfLines={1} adjustsFontSizeToFit maxFontSizeMultiplier={MAX_FONT_SCALE} accessibilityRole="header">
        {title}
      </AppText>
      <View style={styles.side}>
        <Chunky testID="bonus-skip" color={colors.violet} edgeColor={colors.violetEdge} depth={4} radius={20} onPress={onSkip} hitSlop={6} faceStyle={styles.skip}>
          <AppText style={styles.skipText} maxFontSizeMultiplier={MAX_FONT_SCALE}>
            {t("bonus.skip")}
          </AppText>
        </Chunky>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { height: HEIGHT, flexDirection: "row", alignItems: "center", paddingHorizontal: spacing.lg, gap: spacing.sm },
  side: { width: SIDE },
  title: { flex: 1, textAlign: "center" },
  skip: { height: 40, alignItems: "center", justifyContent: "center" },
  skipText: { fontFamily: playFonts.heading, fontSize: 19, lineHeight: 24, color: colors.text },
});
