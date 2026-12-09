import { SymbolView, type SymbolViewProps } from "expo-symbols";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { StyleSheet, View } from "react-native";

import { AppText } from "@/components/app-text";
import { GildedFrame } from "@/components/gilded-frame";
import { Screen } from "@/components/screen";
import { colors, spacing } from "@/theme";

type PlaceholderScreenProps = {
  eyebrow: string;
  title: string;
  description: string;
  symbol: SymbolViewProps["name"];
  children?: ReactNode;
};

/** A tab whose content comes in a later slice. */
export function PlaceholderScreen({ eyebrow, title, description, symbol, children }: PlaceholderScreenProps) {
  const { t } = useTranslation();
  return (
    <Screen scroll edges={["top"]}>
      <View style={styles.header}>
        <AppText variant="label">{eyebrow}</AppText>
        <AppText variant="hero">{title}</AppText>
      </View>
      <GildedFrame>
        <View style={styles.placard}>
          <SymbolView name={symbol} size={44} tintColor={colors.gold} />
          <AppText variant="subtitle" style={styles.center}>
            {description}
          </AppText>
          <AppText variant="caption" style={styles.center}>
            {t("common.comingSoon")}
          </AppText>
        </View>
      </GildedFrame>
      {children}
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { gap: spacing.xs, marginTop: spacing.sm },
  placard: { alignItems: "center", gap: spacing.md, paddingVertical: spacing.xl },
  center: { textAlign: "center" },
});
