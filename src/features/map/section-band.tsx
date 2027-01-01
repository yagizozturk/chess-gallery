import { SymbolView } from "expo-symbols";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, StyleSheet, View } from "react-native";
import Animated, { FadeIn, useAnimatedStyle, withTiming } from "react-native-reanimated";
import Svg, { Defs, LinearGradient, Line, Path, Rect, Stop } from "react-native-svg";

import type { JourneySection } from "@/api/types";
import { AppText } from "@/components/app-text";
import { LockGlyph } from "@/features/map/art";
import { CollectionBadge, isFullCollection } from "@/features/map/collection-badge";
import { fitPainting } from "@/features/map/layout";
import type { SectionTheme } from "@/features/map/section-theme";
import { TileMosaic } from "@/features/map/tile-mosaic";
import { withButtonSound } from "@/features/sound/button-sound";
import { darkMapColors, guessChipColors, playFonts, spacing } from "@/theme";

/** The band's full height, its margins included. */
export const BAND_HEIGHT = 140;
const THUMBNAIL = { maxWidth: 74, maxHeight: 80, frame: 6 };
/** The card's darker bottom edge, its "3D" side. */
const CARD_EDGE = 6;
const CARD_RADIUS = 26;
const CHIP = 34;
const CHIP_EDGE = 3;
const COLOUR_CHANGE = { duration: 250 };
// The band's height is fixed (the list places rows by it), so its text may only grow so much.
const MAX_FONT_SCALE = 1.15;

type SectionBandProps = {
  section: JourneySection;
  /** 1-based position on the map ("Section 2"); null for "Learn the Basics". */
  number: number | null;
  theme: SectionTheme;
  /** Keep the covers on although the painting is revealed (its name is first said elsewhere). */
  holdReveal: boolean;
  onGuess: () => void;
  /** "I already know this" in the guess's place: the lessons can be skipped (specs/038-learn-the-basics). */
  onSkip?: () => void;
  onOpenPainting: () => void;
  onUrlExpired: () => void;
};

/**
 * The band at the top of the map, about the section in the middle of the screen: its number, the
 * painting's name once known, the guess, and the painting so far in a cream frame. A raised card in the
 * section's colour, lighter at the top, a soft cloud behind the painting.
 */
export function SectionBand(props: SectionBandProps) {
  const { section, number, theme, holdReveal, onGuess, onSkip, onOpenPainting, onUrlExpired } = props;
  const { t } = useTranslation();
  const locked = section.status === "locked";
  const revealed = section.revealed && !holdReveal;
  const box = fitPainting(section.painting, THUMBNAIL.maxWidth, THUMBNAIL.maxHeight);
  const colour = useAnimatedStyle(
    () => ({
      backgroundColor: withTiming(theme.accentDark, COLOUR_CHANGE),
      borderBottomColor: withTiming(theme.bandEdge, COLOUR_CHANGE),
    }),
    [theme],
  );

  return (
    // Inset from the screen's sides. Its content fades in anew for every section.
    <View style={styles.band}>
      <Animated.View style={[styles.card, colour]}>
        <CardLight />
        <Animated.View key={section.section_id} entering={FadeIn.duration(220)} style={styles.content}>
          <View style={styles.text} pointerEvents="box-none">
            <View style={styles.names} pointerEvents="none">
              <View style={styles.eyebrowRow}>
                <AppText style={[styles.eyebrow, styles.place]} numberOfLines={1} adjustsFontSizeToFit maxFontSizeMultiplier={MAX_FONT_SCALE}>
                  {number === null ? t("basics.title") : t("map.sectionN", { n: number })}
                </AppText>
                {isFullCollection(section) && number !== null ? (
                  <CollectionBadge />
                ) : locked ? null : (
                  <AppText style={[styles.eyebrow, styles.progress]} maxFontSizeMultiplier={MAX_FONT_SCALE}>
                    {t("map.progress", { open: section.tiles_open, total: section.total_tiles })}
                  </AppText>
                )}
              </View>
              <AppText style={styles.title} numberOfLines={1} accessibilityRole="header" maxFontSizeMultiplier={MAX_FONT_SCALE}>
                {(revealed && section.painting.title) || t("map.unknownPainting")}
              </AppText>
            </View>
            {onSkip ? <SkipLink onPress={onSkip} /> : <BandStatus section={section} theme={theme} revealed={revealed} onGuess={onGuess} />}
          </View>

          <View>
            <Sparks />
            <Pressable
              onPress={withButtonSound(onOpenPainting)}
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
              />
            </Pressable>
          </View>
        </Animated.View>
      </Animated.View>
    </View>
  );
}

/** Under the name: the guess (once a tile is open), the artist once revealed, or the lock. */
function BandStatus({ section, theme, revealed, onGuess }: { section: JourneySection; theme: SectionTheme; revealed: boolean; onGuess: () => void }) {
  const { t } = useTranslation();

  if (section.status === "locked") {
    return (
      <Chip theme={theme} icon={<LockGlyph size={16} color={theme.bandEdge} />}>
        {t("map.lockedTitle")}
      </Chip>
    );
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
        onPress={withButtonSound(onGuess)}
        accessibilityRole="button"
        hitSlop={8}
        style={({ pressed }) => [styles.chip, styles.guess, pressed && styles.pressed]}
      >
        <SymbolView name={{ ios: "paintpalette.fill", android: "palette" }} size={16} tintColor={darkMapColors.buttonText} />
        <AppText style={[styles.chipText, styles.guessText]} numberOfLines={1} maxFontSizeMultiplier={MAX_FONT_SCALE}>
          {t("section.guess")}
        </AppText>
      </Pressable>
    );
  }
  return (
    <Chip theme={theme}>{t("section.guessNeedsTile")}</Chip>
  );
}

/** The way out of the lessons, small: most players who see them want them. */
function SkipLink({ onPress }: { onPress: () => void }) {
  const { t } = useTranslation();
  return (
    <Pressable onPress={withButtonSound(onPress)} accessibilityRole="button" hitSlop={10} style={({ pressed }) => [styles.skip, pressed && styles.pressed]}>
      <AppText style={styles.skipText} numberOfLines={1} maxFontSizeMultiplier={MAX_FONT_SCALE}>
        {t("basics.skip.link")}
      </AppText>
    </Pressable>
  );
}

function Chip({ theme, icon, children }: { theme: SectionTheme; icon?: ReactNode; children: string }) {
  return (
    <View style={[styles.chip, styles.quietChip]} pointerEvents="none">
      {icon}
      <AppText style={[styles.chipText, { color: theme.bandEdge }]} numberOfLines={1} maxFontSizeMultiplier={MAX_FONT_SCALE}>
        {children}
      </AppText>
    </View>
  );
}

/** White light over the section's colour: brighter at the top, and a cloud low on the right. */
function CardLight() {
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <Svg width="100%" height="100%">
        <Defs>
          <LinearGradient id="bandLight" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#FFFFFF" stopOpacity={0.16} />
            <Stop offset="1" stopColor="#FFFFFF" stopOpacity={0} />
          </LinearGradient>
        </Defs>
        <Rect width="100%" height="100%" fill="url(#bandLight)" />
      </Svg>
      <Svg width={180} height={42} viewBox="0 0 180 42" style={styles.cloud}>
        <Path
          d="M0 42C6 33 18 29 30 32 36 16 58 8 78 14 90 4 112 5 122 18 134 11 152 12 160 22 168 18 176 17 180 18V42Z"
          fill="#FFFFFF"
          opacity={0.09}
        />
      </Svg>
    </View>
  );
}

/** Two short gold strokes of light by the painting's top corner. */
function Sparks() {
  return (
    <Svg width={26} height={24} viewBox="0 0 26 24" style={styles.sparks} pointerEvents="none">
      <Line x1={15} y1={3} x2={20} y2={11} stroke={darkMapColors.spark} strokeWidth={4.5} strokeLinecap="round" />
      <Line x1={3} y1={15} x2={12} y2={18} stroke={darkMapColors.spark} strokeWidth={4.5} strokeLinecap="round" />
    </Svg>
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
    overflow: "hidden",
    borderRadius: CARD_RADIUS,
    borderBottomWidth: CARD_EDGE,
  },
  content: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    paddingLeft: spacing.xl,
    paddingRight: spacing.lg,
  },
  cloud: { position: "absolute", right: 0, bottom: 0 },
  sparks: { position: "absolute", left: -30, top: -6 },
  thumbnail: {
    padding: THUMBNAIL.frame,
    borderRadius: 8,
    backgroundColor: darkMapColors.frame,
    borderBottomWidth: 4,
    borderBottomColor: darkMapColors.frameShade,
  },
  text: { flex: 1, gap: 6 },
  names: { gap: 0 },
  eyebrowRow: { flexDirection: "row", alignItems: "center", gap: spacing.md, minHeight: 20 },
  eyebrow: {
    fontFamily: playFonts.bodyBold,
    fontSize: 13,
    lineHeight: 18,
    letterSpacing: 1.6,
    textTransform: "uppercase",
    color: "rgba(255, 255, 255, 0.82)",
  },
  place: { flexShrink: 1 },
  progress: { fontVariant: ["tabular-nums"] },
  title: { fontFamily: playFonts.bodyBold, fontSize: 27, lineHeight: 33, color: "#FFFFFF" },
  artist: { fontFamily: playFonts.body, fontSize: 16, lineHeight: 22, color: "rgba(255, 255, 255, 0.88)" },
  chip: {
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    height: CHIP,
    paddingHorizontal: spacing.lg,
    borderRadius: CHIP / 2,
    borderBottomWidth: CHIP_EDGE,
  },
  quietChip: { backgroundColor: darkMapColors.chip, borderBottomColor: darkMapColors.chipEdge },
  guess: { backgroundColor: guessChipColors.face, borderBottomColor: guessChipColors.edge },
  chipText: { fontFamily: playFonts.bodyBold, fontSize: 14, lineHeight: 18 },
  guessText: { color: darkMapColors.buttonText },
  skip: { alignSelf: "flex-start", minHeight: CHIP, justifyContent: "center" },
  skipText: { fontFamily: playFonts.bodyBold, fontSize: 15, lineHeight: 20, color: "#FFFFFF", textDecorationLine: "underline" },
  pressed: { transform: [{ scale: 0.97 }], opacity: 0.9 },
});
