import { useTranslation } from "react-i18next";
import { StyleSheet, View } from "react-native";

import { AppText } from "@/components/app-text";
import { StarGlyph } from "@/features/map/art";
import { mapColors, radius, spacing } from "@/theme";

/** "Full collection": every tile of the painting opened (achievement full_collection). */
export function CollectionBadge() {
  const { t } = useTranslation();
  return (
    <View style={styles.badge} accessibilityLabel={t("map.fullCollection")}>
      <StarGlyph size={13} color={mapColors.giltDark} />
      <AppText style={styles.label} numberOfLines={1} maxFontSizeMultiplier={1.15}>{t("map.fullCollection")}</AppText>
    </View>
  );
}

/** A section is a full collection when every tile is open (guessed or not). */
export function isFullCollection(section: { tiles_open: number; total_tiles: number }): boolean {
  return section.total_tiles > 0 && section.tiles_open >= section.total_tiles;
}

const styles = StyleSheet.create({
  badge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: radius.pill,
    backgroundColor: mapColors.giltLight,
    borderWidth: 1,
    borderColor: mapColors.gilt,
  },
  label: { fontSize: 11, lineHeight: 15, fontWeight: "700", letterSpacing: 0.6, color: mapColors.giltDark, textTransform: "uppercase" },
});
