import { router } from "expo-router";
import { useState } from "react";
import { StyleSheet, View } from "react-native";

import { AppText } from "@/components/app-text";
import { Button } from "@/components/button";
import { OptionCard } from "@/components/option-card";
import { Screen } from "@/components/screen";
import type { StartLevel } from "@/api/types";
import { START_LEVELS } from "@/features/onboarding/levels";
import { spacing } from "@/theme";

export default function LevelScreen() {
  const [level, setLevel] = useState<StartLevel | null>(null);

  return (
    <Screen
      scroll
      footer={
        <Button
          title="Devam"
          disabled={level === null}
          onPress={() => level && router.push({ pathname: "/onboarding/name", params: { level } })}
        />
      }
    >
      <View style={styles.header}>
        <AppText variant="label">Adım 1 / 2</AppText>
        <AppText variant="title">Satrançla aran nasıl?</AppText>
        <AppText variant="caption">Puzzle'lar buna göre başlar, sonra çözdükçe sana uyum sağlar.</AppText>
      </View>
      <View style={styles.options} accessibilityRole="radiogroup">
        {START_LEVELS.map((option) => (
          <OptionCard
            key={option.value}
            title={option.title}
            description={option.description}
            selected={level === option.value}
            onPress={() => setLevel(option.value)}
          />
        ))}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { gap: spacing.sm, marginTop: spacing.md },
  options: { gap: spacing.md },
});
