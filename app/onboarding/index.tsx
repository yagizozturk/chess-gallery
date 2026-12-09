import { router } from "expo-router";
import { SymbolView, type SymbolViewProps } from "expo-symbols";
import { useTranslation } from "react-i18next";
import { StyleSheet, View } from "react-native";

import { AppText } from "@/components/app-text";
import { Button } from "@/components/button";
import { GildedFrame } from "@/components/gilded-frame";
import { Screen } from "@/components/screen";
import { colors, spacing } from "@/theme";

const STEPS = [
  { key: "solve", symbol: { ios: "puzzlepiece.fill", android: "extension" } },
  { key: "reveal", symbol: { ios: "square.grid.3x3.fill", android: "grid_view" } },
  { key: "guess", symbol: { ios: "paintpalette.fill", android: "palette" } },
] as const satisfies readonly { key: string; symbol: SymbolViewProps["name"] }[];

export default function WelcomeScreen() {
  const { t } = useTranslation();
  return (
    <Screen scroll footer={<Button title={t("onboarding.welcome.start")} onPress={() => router.push("/onboarding/level")} />}>
      <View style={styles.header}>
        <AppText variant="label">{t("onboarding.welcome.eyebrow")}</AppText>
        <AppText variant="hero">{t("onboarding.welcome.title")}</AppText>
        <AppText variant="subtitle">{t("onboarding.welcome.subtitle")}</AppText>
      </View>

      <GildedFrame>
        <View style={styles.steps}>
          {STEPS.map((step, index) => (
            <View key={step.key} style={styles.step}>
              <View style={styles.badge}>
                <SymbolView name={step.symbol} size={22} tintColor={colors.gold} />
              </View>
              <View style={styles.stepText}>
                <AppText variant="title" style={styles.stepTitle}>
                  {index + 1}. {t(`onboarding.welcome.${step.key}Title`)}
                </AppText>
                <AppText variant="caption">{t(`onboarding.welcome.${step.key}Text`)}</AppText>
              </View>
            </View>
          ))}
        </View>
      </GildedFrame>
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { gap: spacing.sm, marginTop: spacing.xl, marginBottom: spacing.md },
  steps: { gap: spacing.xl, paddingVertical: spacing.sm },
  step: { flexDirection: "row", gap: spacing.lg, alignItems: "center" },
  badge: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: colors.navy,
    alignItems: "center",
    justifyContent: "center",
  },
  stepText: { flex: 1, gap: 2 },
  stepTitle: { fontSize: 22, lineHeight: 26 },
});
