import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { StyleSheet } from "react-native";

import { AppText } from "@/components/app-text";
import { Card } from "@/components/card";
import { TitleBar } from "@/features/titles/title-bar";
import { TitleRoad } from "@/features/titles/title-road";
import { type BrushRules, placeAt } from "@/features/titles/title-rules";
import { spacing } from "@/theme";

const ROW = 40;

/** On the profile (specs/035-title-bar): the title bar, and under it the whole road of the titles. */
export function TitleCard({ total, rules }: { total: number; rules: BrushRules }) {
  const { t } = useTranslation();
  const place = useMemo(() => placeAt(total, rules), [total, rules]);
  return (
    <Card style={styles.card}>
      <AppText variant="label">{t("titles.heading")}</AppText>
      <TitleBar total={total} rules={rules} />
      <TitleRoad place={place} rules={rules} rowHeight={ROW} />
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { gap: spacing.md, padding: spacing.lg },
});
