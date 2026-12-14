import { router } from "expo-router";
import { useTranslation } from "react-i18next";
import { StyleSheet, View } from "react-native";

import { AppText } from "@/components/app-text";
import { BackButton } from "@/components/back-button";
import { spacing } from "@/theme";

const HEIGHT = 64;
// The header's height is fixed, so its title may only grow so much.
const MAX_FONT_SCALE = 1.3;

/** The top of a pushed screen (settings, licences): the round back button and the title in the middle. */
export function ScreenHeader({ title, onBack = () => router.back() }: { title: string; onBack?: () => void }) {
  const { t } = useTranslation();
  return (
    <View style={styles.bar}>
      <View style={styles.side}>
        <BackButton onPress={onBack} accessibilityLabel={t("common.back")} />
      </View>
      <AppText variant="title" style={styles.title} numberOfLines={1} maxFontSizeMultiplier={MAX_FONT_SCALE} accessibilityRole="header">
        {title}
      </AppText>
      {/* Balances the back button, so the title stays in the middle. */}
      <View style={styles.side} />
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { height: HEIGHT, flexDirection: "row", alignItems: "center", paddingHorizontal: spacing.lg, gap: spacing.sm },
  side: { width: 56 },
  title: { flex: 1, textAlign: "center" },
});
