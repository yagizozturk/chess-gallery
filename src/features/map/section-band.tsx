import { SymbolView } from "expo-symbols";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, StyleSheet, View } from "react-native";
import Animated, { FadeIn, useAnimatedStyle, withTiming } from "react-native-reanimated";

import type { JourneySection } from "@/api/types";
import { AppText } from "@/components/app-text";
import { LockGlyph } from "@/features/map/art";
import { CollectionBadge, isFullCollection } from "@/features/map/collection-badge";
import { fitPainting } from "@/features/map/layout";
import type { SectionTheme } from "@/features/map/section-theme";
import { TileMosaic } from "@/features/map/tile-mosaic";
import { colors, darkMapColors, fonts, mapColors, radius, spacing } from "@/theme";

/** The band's full height, its margins included. */
export const BAND_HEIGHT = 112;
const THUMBNAIL = { maxWidth: 84, maxHeight: 70, frame: 5 };
/** The card's darker bottom edge, its "3D" side. */
const CARD_EDGE = 5;
// The band's height is fixed (the list places rows by it), so its text may only grow so much.
const MAX_FONT_SCALE = 1.15;

type SectionBandProps = {
  section: JourneySection;
  /** 1-based position on the map ("Section 2"). */
  number: number;
  theme: SectionTheme;
  /** Keep the covers on although the painting is revealed (the guess result is still open). */
  holdReveal: boolean;
  liftTileIndex: number | null;
  onLiftDone: () => void;
  onGuess: () => void;
  onOpenPainting: () => void;
  onUrlExpired: () => void;
};

/**
 * The band at the top of the map, about the section in the middle of the screen: its number, the
 * painting's name once known, the guess, and the painting so far. Its colour follows the section.
 */
export function SectionBand(props: SectionBandProps) {
  const { section, number, theme, holdReveal, liftTileIndex, onLiftDone, onGuess, onOpenPainting, onUrlExpired } = props;
  const { t } = useTranslation();
  const locked = section.status === "locked";
  const revealed = section.revealed && !holdReveal;
  const box = fitPainting(section.painting, THUMBNAIL.maxWidth, THUMBNAIL.maxHeight);
  const colour = useAnimatedStyle(() => ({ backgroundColor: withTiming(theme.accentDark, { duration: 250 }) }), [theme]);

  return (
    // A raised card (a darker bottom edge), inset from the screen's sides. Its content fades in anew for
    // every section.
    <View style={styles.band}>
      <Animated.View style={[styles.card, colour]}>
        <Animated.View key={section.section_id} entering={FadeIn.duration(220)} style={styles.content}>
          <View style={styles.text} pointerEvents="box-none">
            <View style={styles.names} pointerEvents="none">
              <View style={styles.eyebrowRow}>
                <AppText variant="label" style={styles.eyebrow} maxFontSizeMultiplier={MAX_FONT_SCALE}>
                  {t("map.sectionN", { n: number })}
                </AppText>
                {isFullCollection(section) ? (
                  <CollectionBadge />
                ) : locked ? null : (
                  <AppText variant="caption" style={styles.progress} maxFontSizeMultiplier={MAX_FONT_SCALE}>
                    {t("map.progress", { open: section.tiles_open, total: section.total_tiles })}
                  </AppText>
                )}
              </View>
              <AppText style={styles.title} numberOfLines={1} accessibilityRole="header" maxFontSizeMultiplier={MAX_FONT_SCALE}>
                {(revealed && section.painting.title) || t("map.unknownPainting")}
              </AppText>
            </View>
            <BandStatus section={section} revealed={revealed} onGuess={onGuess} />
          </View>

          <Pressable
            onPress={onOpenPainting}
            accessibilityRole="imagebutton"
            accessibilityLabel={t("map.enlarge")}
            hitSlop={8}
            style={({ pressed }) => [styles.thumbnail, pressed && styles.pressed]}
          >
            <TileMosaic
              rows={section.grid_rows}
              cols={section.grid_cols}
              width={box.width}
              height={box.height}
              tiles={section.tiles}
              fullImageUrl={section.painting.full_image_url}
              revealed={revealed}
              onUrlExpired={onUrlExpired}
              liftTileIndex={liftTileIndex}
              onLiftDone={onLiftDone}
            />
          </Pressable>
        </Animated.View>
      </Animated.View>
    </View>
  );
}

/** Under the name: the guess (or the wait for it), the artist once revealed, or the lock. */
function BandStatus({ section, revealed, onGuess }: { section: JourneySection; revealed: boolean; onGuess: () => void }) {
  const { t } = useTranslation();

  if (section.status === "locked") {
    return <Chip icon={<LockGlyph size={15} />}>{t("map.lockedTitle")}</Chip>;
  }
  if (section.revealed) {
    return (
      <View pointerEvents="none">
        <AppText style={styles.artist} numberOfLines={1} maxFontSizeMultiplier={MAX_FONT_SCALE}>
          {revealed ? section.painting.artist : ""}
        </AppText>
      </View>
    );
  }
  if (section.can_guess) {
    return (
      <Pressable
        onPress={onGuess}
        accessibilityRole="button"
        hitSlop={8}
        style={({ pressed }) => [styles.chip, styles.guess, pressed && styles.pressed]}
      >
        <SymbolView name={{ ios: "paintpalette.fill", android: "palette" }} size={15} tintColor={colors.navy} />
        <AppText style={[styles.chipText, styles.guessText]} numberOfLines={1} maxFontSizeMultiplier={MAX_FONT_SCALE}>
          {t("section.guess")}
        </AppText>
      </Pressable>
    );
  }
  return (
    <Chip>
      {section.tiles_open === 0
        ? t("section.guessNeedsTile")
        : t("section.guessIn", { count: section.tiles_until_next_guess ?? 0 })}
    </Chip>
  );
}

function Chip({ icon, children }: { icon?: ReactNode; children: string }) {
  return (
    <View style={[styles.chip, styles.quietChip]} pointerEvents="none">
      {icon}
      <AppText style={styles.chipText} numberOfLines={1} maxFontSizeMultiplier={MAX_FONT_SCALE}>
        {children}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  band: {
    height: BAND_HEIGHT,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.xs,
    paddingBottom: spacing.md,
  },
  card: {
    flex: 1,
    borderRadius: radius.lg,
    borderBottomWidth: CARD_EDGE,
    borderBottomColor: darkMapColors.shadow,
  },
  content: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
  },
  thumbnail: {
    padding: THUMBNAIL.frame,
    borderRadius: 4,
    backgroundColor: darkMapColors.frame,
    borderBottomWidth: 3,
    borderBottomColor: darkMapColors.frameShade,
  },
  text: { flex: 1, gap: 2 },
  names: { gap: 2 },
  eyebrowRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm, minHeight: 20 },
  eyebrow: { color: "rgba(255, 255, 255, 0.78)" },
  progress: { color: "rgba(255, 255, 255, 0.78)", fontVariant: ["tabular-nums"] },
  title: { fontFamily: fonts.displayBold, fontSize: 25, lineHeight: 30, color: "#FFFFFF" },
  artist: { fontFamily: fonts.displayItalic, fontSize: 18, lineHeight: 28, color: "#FFFFFF" },
  chip: {
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    height: 30,
    paddingHorizontal: spacing.md,
    borderRadius: radius.pill,
  },
  quietChip: { backgroundColor: "rgba(0, 0, 0, 0.22)" },
  guess: { backgroundColor: mapColors.giltLight, borderWidth: 1, borderColor: mapColors.giltDark },
  chipText: { fontSize: 13, lineHeight: 18, fontWeight: "600", color: "#FFFFFF" },
  guessText: { color: colors.navy },
  pressed: { transform: [{ scale: 0.97 }], opacity: 0.9 },
});
