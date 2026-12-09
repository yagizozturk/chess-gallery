import { Pressable, StyleSheet, View } from "react-native";
import { useTranslation } from "react-i18next";

import type { JourneySection } from "@/api/types";
import { AppText } from "@/components/app-text";
import { LockGlyph, PaintingFrame, Rosette } from "@/features/map/art";
import { CollectionBadge, isFullCollection } from "@/features/map/collection-badge";
import { frameThickness, paintingBox } from "@/features/map/layout";
import { PulseHalo } from "@/features/map/pulse-halo";
import { TileMosaic } from "@/features/map/tile-mosaic";
import { colors, fonts, mapColors, radius, spacing } from "@/theme";

type JourneyStopProps = {
  section: JourneySection;
  /** 1-based position on the map ("Painting 2"). */
  number: number;
  width: number;
  onPress: () => void;
  onUrlExpired: () => void;
};

/** One section on the main map: the framed painting as far as it is uncovered, and its plaque. */
export function JourneyStop({ section, number, width, onPress, onUrlExpired }: JourneyStopProps) {
  const { t } = useTranslation();
  const box = paintingBox(width, section.painting);
  const thickness = frameThickness(width);
  const locked = section.status === "locked";
  const named = section.revealed && section.painting.title;

  const title = named ? section.painting.title! : t("map.paintingN", { n: number });
  const subtitle = named
    ? section.painting.artist!
    : locked
      ? t("map.lockedTitle")
      : t("map.progress", { open: section.tiles_open, total: section.total_tiles });

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${title}, ${subtitle}`}
      accessibilityState={{ disabled: locked }}
      style={({ pressed }) => [styles.root, pressed && styles.pressed]}
    >
      <View>
        {section.status === "active" ? <PulseHalo radius={8} style={styles.halo} /> : null}
        <PaintingFrame variant={section.status} thickness={thickness}>
          <TileMosaic
            rows={section.grid_rows}
            cols={section.grid_cols}
            width={box.width}
            height={box.height}
            tiles={section.tiles}
            fullImageUrl={section.painting.full_image_url}
            revealed={section.revealed}
            onUrlExpired={onUrlExpired}
          />
          {locked ? (
            <View style={styles.lockVeil}>
              <View style={styles.lockBadge}>
                <LockGlyph size={30} />
              </View>
            </View>
          ) : null}
        </PaintingFrame>
        {section.status === "completed" ? (
          <View style={styles.rosette}>
            <Rosette size={44} />
          </View>
        ) : null}
      </View>

      <View style={[styles.plaque, locked && styles.plaqueLocked]}>
        <AppText style={[styles.plaqueTitle, locked && styles.mutedText]} numberOfLines={2}>
          {title}
        </AppText>
        <AppText variant="caption" style={[styles.plaqueSubtitle, locked && styles.mutedText]} numberOfLines={1}>
          {subtitle}
        </AppText>
        {isFullCollection(section) ? (
          <View style={styles.badge}>
            <CollectionBadge />
          </View>
        ) : null}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { alignItems: "center", gap: spacing.md },
  pressed: { transform: [{ scale: 0.98 }] },
  halo: { margin: -14 },
  lockVeil: {
    ...StyleSheet.absoluteFill,
    backgroundColor: "rgba(163, 156, 144, 0.72)",
    alignItems: "center",
    justifyContent: "center",
  },
  lockBadge: {
    width: 54,
    height: 54,
    borderRadius: 27,
    backgroundColor: "rgba(239, 227, 200, 0.92)",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1.5,
    borderColor: "#8A8378",
  },
  rosette: { position: "absolute", top: -16, right: -14 },
  plaque: {
    minWidth: 150,
    maxWidth: 240,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.sm,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: mapColors.giltDark,
    alignItems: "center",
  },
  plaqueLocked: { borderColor: mapColors.stone, backgroundColor: mapColors.parchmentShade },
  plaqueTitle: { fontFamily: fonts.display, fontSize: 19, lineHeight: 22, color: colors.navy, textAlign: "center" },
  plaqueSubtitle: { color: mapColors.ink, textAlign: "center" },
  mutedText: { color: "#7D766B" },
  badge: { marginTop: spacing.xs },
});
