import { router } from "expo-router";
import { SymbolView, type SymbolViewProps } from "expo-symbols";
import { StyleSheet, View } from "react-native";

import { AppText } from "@/components/app-text";
import { Button } from "@/components/button";
import { GildedFrame } from "@/components/gilded-frame";
import { Screen } from "@/components/screen";
import { colors, spacing } from "@/theme";

const STEPS: { symbol: SymbolViewProps["name"]; title: string; text: string }[] = [
  { symbol: "puzzlepiece.fill", title: "Puzzle çöz", text: "Her adımda bir satranç puzzle'ı seni bekliyor." },
  { symbol: "square.grid.3x3.fill", title: "Karesini aç", text: "Her çözüm, müzedeki bir tablonun bir karesini açar." },
  { symbol: "paintpalette.fill", title: "Tabloyu bil", text: "Kareler açıldıkça tabloyu tahmin et; erken bilene ödül var." },
];

export default function WelcomeScreen() {
  return (
    <Screen scroll footer={<Button title="Başla" onPress={() => router.push("/onboarding/level")} />}>
      <View style={styles.header}>
        <AppText variant="label">Hoş geldin</AppText>
        <AppText variant="hero">Art of Chess</AppText>
        <AppText variant="subtitle">Satranç hamleleriyle açılan bir müze.</AppText>
      </View>

      <GildedFrame>
        <View style={styles.steps}>
          {STEPS.map((step, index) => (
            <View key={step.title} style={styles.step}>
              <View style={styles.badge}>
                <SymbolView name={step.symbol} size={22} tintColor={colors.gold} />
              </View>
              <View style={styles.stepText}>
                <AppText variant="title" style={styles.stepTitle}>
                  {index + 1}. {step.title}
                </AppText>
                <AppText variant="caption">{step.text}</AppText>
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
