import { useTranslation } from "react-i18next";
import { StyleSheet, View } from "react-native";

import { AppText } from "@/components/app-text";
import type { SectionTheme } from "@/features/map/section-theme";
import { darkMapColors, playFonts, spacing } from "@/theme";

// The names are on the wall, so they may only grow so much.
const MAX_FONT_SCALE = 1.2;
const DIAMOND = 9;

type SectionDividerProps = {
  /** 1-based position on the map. */
  number: number;
  /** The section's own name; without one the line says the number only. */
  name: string | null;
  theme: SectionTheme;
  height: number;
};

/**
 * Where a section starts, under its gate (or its first step): a line in the section's colour broken by
 * "◆ SECTION 2 ◆", and the section's name under it in cream. Climbing up, the player crosses it into
 * the section.
 */
export function SectionDivider({ number, name, theme, height }: SectionDividerProps) {
  const { t } = useTranslation();
  const label = t("map.sectionN", { n: number });
  return (
    <View
      style={[styles.root, { height }]}
      accessible
      accessibilityRole="header"
      accessibilityLabel={name ? `${label}, ${name}` : label}
    >
      <View style={styles.rule}>
        <View style={[styles.line, { backgroundColor: theme.accent }]} />
        <View style={styles.diamond} />
        <AppText style={[styles.eyebrow, { color: theme.accent }]} numberOfLines={1} maxFontSizeMultiplier={MAX_FONT_SCALE}>
          {label}
        </AppText>
        <View style={styles.diamond} />
        <View style={[styles.line, { backgroundColor: theme.accent }]} />
      </View>
      {name ? (
        <AppText style={styles.name} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6} maxFontSizeMultiplier={MAX_FONT_SCALE}>
          {name}
        </AppText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { justifyContent: "center", gap: spacing.sm, paddingHorizontal: spacing.xl },
  rule: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  line: { flex: 1, height: 2, borderRadius: 1 },
  diamond: { width: DIAMOND, height: DIAMOND, transform: [{ rotate: "45deg" }], backgroundColor: darkMapColors.spark },
  eyebrow: {
    fontFamily: playFonts.bodyBold,
    fontSize: 16,
    lineHeight: 22,
    letterSpacing: 2.4,
    textTransform: "uppercase",
  },
  name: { fontFamily: playFonts.heading, fontSize: 36, lineHeight: 44, color: darkMapColors.frame, textAlign: "center" },
});
