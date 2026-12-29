import { useTranslation } from "react-i18next";
import { StyleSheet, View } from "react-native";

import { AppText } from "@/components/app-text";
import { Card } from "@/components/card";
import { GameBadge } from "@/features/bonus/bonus-art";
import { PuzzleButton } from "@/features/puzzle/puzzle-ui";
import { spacing } from "@/theme";

const BADGE = 80;

/** Between an opening's lesson and its test: how the test counts (specs/036-bonus-games). */
export function OpeningRules({ pass, onStart }: { pass: number; onStart: () => void }) {
  const { t } = useTranslation();
  return (
    <View style={styles.root}>
      <GameBadge game="opening" size={BADGE} />
      <AppText variant="hero" style={styles.center} accessibilityRole="header">
        {t("bonus.opening.rulesTitle")}
      </AppText>
      <Card style={styles.card}>
        <AppText style={styles.center}>{t("bonus.opening.rules")}</AppText>
        <AppText variant="subtitle" style={styles.center}>
          {t("bonus.opening.pass", { pass })}
        </AppText>
      </Card>
      <View style={styles.button}>
        <PuzzleButton title={t("bonus.opening.startTest")} onPress={onStart} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, alignItems: "center", justifyContent: "center", gap: spacing.xl, padding: spacing.xl },
  center: { textAlign: "center" },
  card: { alignSelf: "stretch", alignItems: "center" },
  button: { alignSelf: "stretch" },
});
