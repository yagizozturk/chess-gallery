import { SymbolView } from "expo-symbols";
import { useTranslation } from "react-i18next";
import { StyleSheet, View } from "react-native";

import { AppText } from "@/components/app-text";
import { Card } from "@/components/card";
import { TitleBar } from "@/features/titles/title-bar";
import { type BrushRules, placeAt } from "@/features/titles/title-rules";
import { useTitleText } from "@/features/titles/use-title-text";
import { colors, playFonts, radius, spacing } from "@/theme";

/** On the profile (specs/035-title-bar): the title bar, and the seven titles, the ones not reached yet dim. */
export function TitleCard({ total, rules }: { total: number; rules: BrushRules }) {
  const { t, i18n } = useTranslation();
  const text = useTitleText();
  const place = placeAt(total, rules);
  return (
    <Card style={styles.card}>
      <AppText variant="label">{t("titles.heading")}</AppText>
      <TitleBar total={total} rules={rules} size="large" />
      <View style={styles.list}>
        {rules.titles.map((title, index) => {
          const now = index === place.title;
          const ahead = index > place.title;
          return (
            <View key={title.slug} style={[styles.row, now && styles.now, ahead && styles.ahead]} accessible>
              <SymbolView
                name={ahead ? { ios: "lock.fill", android: "lock" } : now ? { ios: "paintbrush.pointed.fill", android: "brush" } : { ios: "checkmark.circle.fill", android: "check_circle" }}
                size={20}
                tintColor={now ? colors.text : colors.accent}
              />
              <AppText style={styles.name} numberOfLines={1}>
                {text.name(title)}
              </AppText>
              <AppText style={[styles.from, now && styles.fromNow]} numberOfLines={1}>
                {(title.thresholds[0] ?? 0).toLocaleString(i18n.language)}
              </AppText>
            </View>
          );
        })}
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { gap: spacing.md, padding: spacing.lg },
  list: { gap: 2 },
  row: { flexDirection: "row", alignItems: "center", gap: spacing.md, minHeight: 40, paddingHorizontal: spacing.md, borderRadius: radius.lg },
  now: { backgroundColor: colors.violet },
  ahead: { opacity: 0.45 },
  name: { flex: 1, fontFamily: playFonts.heading, fontSize: 18, lineHeight: 24, color: colors.text },
  from: { fontFamily: playFonts.bodyBold, fontSize: 16, lineHeight: 22, color: colors.textMuted, fontVariant: ["tabular-nums"] },
  fromNow: { color: colors.text },
});
