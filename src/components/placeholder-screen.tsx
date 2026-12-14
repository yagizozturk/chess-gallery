import { Image, type ImageSource } from "expo-image";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { StyleSheet, View } from "react-native";

import { AppText } from "@/components/app-text";
import { Card } from "@/components/card";
import { Screen } from "@/components/screen";
import { colors, spacing } from "@/theme";

type PlaceholderScreenProps = {
  eyebrow: string;
  title: string;
  description: string;
  /** The tab's own icon (assets/icons), large. */
  icon: ImageSource;
  children?: ReactNode;
};

/** A tab whose content comes in a later slice. */
export function PlaceholderScreen({ eyebrow, title, description, icon, children }: PlaceholderScreenProps) {
  const { t } = useTranslation();
  return (
    <Screen scroll edges={["top"]}>
      <TabHeader eyebrow={eyebrow} title={title} />
      <Card style={styles.placard}>
        <View style={styles.halo}>
          <Image source={icon} style={styles.icon} contentFit="contain" />
        </View>
        <AppText variant="subtitle" style={styles.center}>
          {description}
        </AppText>
        <View style={styles.soon}>
          <AppText variant="label" style={styles.soonText}>
            {t("common.comingSoon")}
          </AppText>
        </View>
      </Card>
      {children}
    </Screen>
  );
}

/** The top of a tab: a small violet line over the big title. */
export function TabHeader({ eyebrow, title }: { eyebrow: string; title: string }) {
  return (
    <View style={styles.header}>
      <AppText variant="label">{eyebrow}</AppText>
      <AppText variant="hero" accessibilityRole="header">
        {title}
      </AppText>
    </View>
  );
}

const ICON = 108;

const styles = StyleSheet.create({
  header: { gap: 2, marginTop: spacing.sm },
  placard: { alignItems: "center", gap: spacing.lg, paddingVertical: spacing.xxl },
  halo: {
    width: ICON + 32,
    height: ICON + 32,
    borderRadius: (ICON + 32) / 2,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.surfaceSunken,
  },
  icon: { width: ICON, height: ICON },
  center: { textAlign: "center" },
  soon: { paddingHorizontal: spacing.lg, paddingVertical: 6, borderRadius: 999, backgroundColor: colors.surfaceSunken },
  soonText: { textTransform: "none", letterSpacing: 0, color: colors.textMuted },
});
