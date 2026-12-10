import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Linking, Pressable, SectionList, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { AppText } from "@/components/app-text";
import notices from "@/features/licenses/notices.json";
import { colors, radius, spacing } from "@/theme";

type Notice = { name: string; version?: string; license: string; url?: string; text: number };

const keyOf = (notice: Notice) => `${notice.name}@${notice.version ?? ""}`;

/** Settings → Licences: artwork and open-source software, each with its full text (npm run licenses). */
export default function LicensesScreen() {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const [open, setOpen] = useState<string | null>(null);
  const sections: { title: string; data: Notice[] }[] = [
    { title: t("licenses.art"), data: notices.art },
    { title: t("licenses.libraries"), data: notices.libraries },
  ];

  return (
    <SectionList
      style={styles.list}
      contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + spacing.xl }]}
      sections={sections}
      keyExtractor={keyOf}
      extraData={open}
      stickySectionHeadersEnabled={false}
      ListHeaderComponent={<AppText variant="caption">{t("licenses.intro")}</AppText>}
      renderSectionHeader={({ section }) => (
        <AppText variant="label" style={styles.sectionTitle}>
          {section.title}
        </AppText>
      )}
      renderItem={({ item }) => {
        const key = keyOf(item);
        const expanded = open === key;
        return (
          <View style={styles.item}>
            <Pressable
              style={({ pressed }) => [styles.header, pressed && styles.pressed]}
              onPress={() => setOpen(expanded ? null : key)}
              accessibilityRole="button"
              accessibilityState={{ expanded }}
            >
              <AppText style={styles.name}>{item.name}</AppText>
              <AppText variant="caption">{[item.version, item.license].filter(Boolean).join(" · ")}</AppText>
            </Pressable>
            {expanded ? (
              <View style={styles.details}>
                {item.url ? (
                  <AppText
                    variant="caption"
                    style={styles.link}
                    accessibilityRole="link"
                    onPress={() => void Linking.openURL(item.url!).catch(() => undefined)}
                  >
                    {item.url}
                  </AppText>
                ) : null}
                <AppText variant="caption">{notices.texts[item.text]}</AppText>
              </View>
            ) : null}
          </View>
        );
      }}
    />
  );
}

const styles = StyleSheet.create({
  list: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.xl, gap: spacing.sm },
  sectionTitle: { marginTop: spacing.lg },
  item: {
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    overflow: "hidden",
  },
  header: { paddingHorizontal: spacing.lg, paddingVertical: spacing.md, gap: 2 },
  pressed: { backgroundColor: colors.surfaceSunken },
  name: { fontSize: 15 },
  details: { paddingHorizontal: spacing.lg, paddingBottom: spacing.lg, gap: spacing.sm },
  link: { color: colors.goldDark, textDecorationLine: "underline" },
});
