import { router } from "expo-router";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { StyleSheet, View } from "react-native";

import { AppText } from "@/components/app-text";
import { Button } from "@/components/button";
import { OptionCard } from "@/components/option-card";
import { Screen } from "@/components/screen";
import type { StartLevel } from "@/api/types";
import { START_LEVELS } from "@/features/onboarding/levels";
import { spacing } from "@/theme";

export default function LevelScreen() {
  const { t } = useTranslation();
  const [level, setLevel] = useState<StartLevel | null>(null);

  return (
    <Screen
      scroll
      footer={
        <Button
          title={t("onboarding.level.continue")}
          disabled={level === null}
          onPress={() => level && router.push({ pathname: "/onboarding/name", params: { level } })}
        />
      }
    >
      <View style={styles.header}>
        <AppText variant="label">{t("onboarding.level.step")}</AppText>
        <AppText variant="title">{t("onboarding.level.title")}</AppText>
        <AppText variant="caption">{t("onboarding.level.hint")}</AppText>
      </View>
      <View style={styles.options} accessibilityRole="radiogroup">
        {START_LEVELS.map((option) => (
          <OptionCard
            key={option}
            title={t(`levels.${option}.title`)}
            description={t(`levels.${option}.description`)}
            selected={level === option}
            onPress={() => setLevel(option)}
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
