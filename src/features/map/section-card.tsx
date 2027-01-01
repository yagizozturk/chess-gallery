import { SymbolView } from "expo-symbols";
import { type ReactNode, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, StyleSheet, useWindowDimensions, View } from "react-native";
import Animated, {
  Easing,
  Extrapolation,
  FadeIn,
  interpolate,
  type SharedValue,
  useAnimatedReaction,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSequence,
  withTiming,
} from "react-native-reanimated";
import Svg, { Defs, LinearGradient, Line, Path, Rect, Stop } from "react-native-svg";
import { scheduleOnRN } from "react-native-worklets";

import type { JourneySection } from "@/api/types";
import { AppText } from "@/components/app-text";
import { isBasics } from "@/features/basics/basics-section";
import { LockGlyph, StarGlyph } from "@/features/map/art";
import {
  CARD_EDGE,
  CARD_TOP,
  cardHeight,
  COMPACT_HEIGHT,
  COMPACT_INSET,
  COMPACT_PAINTING,
  guessChance,
  paintingPlaces,
  WIDE_HEIGHT,
} from "@/features/map/card-rules";
import { CollectionBadge, isFullCollection } from "@/features/map/collection-badge";
import { fitPainting } from "@/features/map/layout";
import type { SectionTheme } from "@/features/map/section-theme";
import { TileMosaic } from "@/features/map/tile-mosaic";
import type { CardCollapse } from "@/features/map/use-card-collapse";
import { useCardReveal } from "@/features/map/use-card-reveal";
import { withButtonSound } from "@/features/sound/button-sound";
import { darkMapColors, guessChipColors, playFonts, spacing } from "@/theme";

/** The painting on the wide card, and the cream frame around it. */
const THUMBNAIL = { maxWidth: 74, maxHeight: 80, frame: 6, edge: 4 };
const CARD_RADIUS = 26;
const CHIP = 34;
const CHIP_EDGE = 3;
/** The small card's magnifier: the smallest comfortable touch. */
const MAGNIFIER = 44;
const COLOUR_CHANGE = { duration: 250 };
/** A section's content coming in. */
const CONTENT_MS = 220;
/** A freshly opened tile's cloth lifts, and the bar fills to the new count. */
const LIFT_MS = 650;
const FILL_MS = 700;
/** A painting's name longer than this is written smaller, on up to two lines. */
const SHORT_TITLE = 12;
// The card's height is fixed, so its text may only grow so much.
const MAX_FONT_SCALE = 1.15;

type SectionCardProps = {
  section: JourneySection;
  /** 1-based position on the map ("Section 2"); null for "Learn the Basics". */
  number: number | null;
  theme: SectionTheme;
  collapse: CardCollapse;
  userId: string | null;
  /** Nothing is over the map: new tiles may open on the card. */
  calm: boolean;
  /** Keep the covers on although the painting is revealed (its name is first said elsewhere). */
  holdReveal: boolean;
  onGuess: () => void;
  /** The magnifier before the first open tile: says what the guess needs. */
  onGuessWaiting: () => void;
  /** "I already know this" in the guess's place: the lessons can be skipped (specs/038-learn-the-basics). */
  onSkip?: () => void;
  onOpenPainting: () => void;
  onUrlExpired: () => void;
};

/**
 * The card over the top of the map, about the section in the middle of the screen
 * (specs/039-collapsing-section-card). Wide: its number, the painting's name once known, how much of it is
 * open, the guess, and the painting so far in a cream frame. Small, once the player scrolls: the painting,
 * the name and the progress on one line, with a magnifier for the guess; a tap makes it wide again. Both
 * are always there, and `collapse.progress` takes the one into the other.
 */
export function SectionCard(props: SectionCardProps) {
  const { section, theme, collapse } = props;
  const { progress, scroll, expand } = collapse;
  const { t } = useTranslation();
  const [compact, setCompact] = useState(false);
  useAnimatedReaction(
    () => scroll.value.compact,
    (now, before) => {
      if (now !== before) scheduleOnRN(setCompact, now);
    },
  );
  const colour = useAnimatedStyle(
    () => ({
      backgroundColor: withTiming(theme.accentDark, COLOUR_CHANGE),
      borderBottomColor: withTiming(theme.bandEdge, COLOUR_CHANGE),
    }),
    [theme],
  );
  const size = useAnimatedStyle(() => ({ height: cardHeight(progress.value) }));
  const veil = useAnimatedStyle(() => ({ height: CARD_TOP + cardHeight(progress.value) / 2 }));
  const title = compactTitle(section, props.holdReveal, t);
  const state =
    section.status === "locked" ? t("map.lockedTitle") : t("map.tilesOpen", { open: section.tiles_open, total: section.total_tiles });

  return (
    // Around the card the map takes the touches.
    <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
      {/* The map goes under the card's middle, not on between the card and the top bar. */}
      <Animated.View style={[styles.veil, veil]} pointerEvents="none" />
      <Animated.View style={[styles.card, colour, size]}>
        <CardLight />
        {compact ? (
          <Pressable
            testID="card-body"
            style={StyleSheet.absoluteFill}
            onPress={withButtonSound(expand)}
            accessibilityRole="button"
            accessibilityLabel={`${title}, ${state}`}
            accessibilityHint={t("map.expandCard")}
            accessibilityState={{ expanded: false }}
          />
        ) : null}
        {/* Anew for every section: its content fades in, the card keeps its size. */}
        <CardContent key={section.section_id} {...props} compact={compact} progress={progress} />
      </Animated.View>
    </View>
  );
}

/** What the small card calls a section: the painting once its name is known; the lessons by their own name. */
function compactTitle(section: JourneySection, holdReveal: boolean, t: ReturnType<typeof useTranslation>["t"]): string {
  const name = section.revealed && !holdReveal ? section.painting.title : null;
  return name || t(isBasics(section) ? "basics.title" : "map.unknownPainting");
}

function CardContent(props: SectionCardProps & { compact: boolean; progress: SharedValue<number> }) {
  const { section, number, theme, userId, calm, holdReveal, onGuess, onGuessWaiting, onSkip, onOpenPainting, onUrlExpired, compact, progress } = props;
  const { t } = useTranslation();
  const { width } = useWindowDimensions();
  const { waiting, lifting } = useCardReveal(userId, section, calm);

  const locked = section.status === "locked";
  const revealed = section.revealed && !holdReveal;
  const title = (revealed && section.painting.title) || t("map.unknownPainting");
  const open = section.tiles_open - waiting.length;
  const full = isFullCollection({ tiles_open: open, total_tiles: section.total_tiles });
  const box = fitPainting(section.painting, THUMBNAIL.maxWidth, THUMBNAIL.maxHeight);
  const frame = { width: box.width + THUMBNAIL.frame * 2, height: box.height + THUMBNAIL.frame * 2 + THUMBNAIL.edge };
  const place = paintingPlaces(width - spacing.lg * 2, frame, spacing.lg);
  const { moveX, moveY, scale } = place;
  const chance = guessChance(section);

  const wideStyle = useAnimatedStyle(() => ({
    opacity: interpolate(progress.value, [0, 0.45], [1, 0], Extrapolation.CLAMP),
    transform: [{ translateY: -14 * progress.value }],
  }));
  const compactStyle = useAnimatedStyle(() => ({
    opacity: interpolate(progress.value, [0.45, 1], [0, 1], Extrapolation.CLAMP),
    transform: [{ translateY: 12 * (1 - progress.value) }],
  }));
  const paintingStyle = useAnimatedStyle(
    () => ({
      transform: [
        { translateX: moveX * progress.value },
        { translateY: moveY * progress.value },
        { scale: 1 + (scale - 1) * progress.value },
      ],
    }),
    [moveX, moveY, scale],
  );
  const sparksStyle = useAnimatedStyle(() => ({ opacity: interpolate(progress.value, [0, 0.4], [1, 0], Extrapolation.CLAMP) }));

  return (
    <Animated.View entering={FadeIn.duration(CONTENT_MS)} style={StyleSheet.absoluteFill} pointerEvents="box-none">
      <Animated.View
        style={[styles.wide, { right: spacing.lg + frame.width + spacing.md }, wideStyle]}
        pointerEvents={compact ? "none" : "box-none"}
        accessibilityElementsHidden={compact}
        importantForAccessibility={compact ? "no-hide-descendants" : "auto"}
      >
        <View pointerEvents="none">
          <View style={styles.eyebrowRow}>
            <AppText style={styles.eyebrow} numberOfLines={1} adjustsFontSizeToFit maxFontSizeMultiplier={MAX_FONT_SCALE}>
              {number === null ? t("basics.title") : t("map.sectionN", { n: number })}
            </AppText>
            {full && number !== null ? <CollectionBadge /> : null}
          </View>
          <AppText
            style={[styles.title, title.length > SHORT_TITLE && styles.longTitle]}
            numberOfLines={2}
            accessibilityRole="header"
            maxFontSizeMultiplier={MAX_FONT_SCALE}
          >
            {title}
          </AppText>
          {revealed && section.painting.artist ? (
            <AppText style={styles.artist} numberOfLines={1} maxFontSizeMultiplier={MAX_FONT_SCALE}>
              {section.painting.artist}
            </AppText>
          ) : null}
        </View>
        {locked ? null : <ProgressLine open={open} total={section.total_tiles} />}
        {onSkip ? <SkipLink onPress={onSkip} /> : <CardStatus section={section} theme={theme} onGuess={onGuess} />}
      </Animated.View>

      <Animated.View
        style={[styles.compact, compactStyle]}
        pointerEvents={compact ? "box-none" : "none"}
        accessibilityElementsHidden={!compact}
        importantForAccessibility={compact ? "auto" : "no-hide-descendants"}
      >
        {/* Said by the card's own touch area. */}
        <View style={styles.compactText} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          <AppText style={styles.compactTitle} numberOfLines={1} maxFontSizeMultiplier={MAX_FONT_SCALE}>
            {compactTitle(section, holdReveal, t)}
          </AppText>
          {locked ? (
            <View style={styles.lockedRow}>
              <LockGlyph size={14} color={darkMapColors.chip} />
              <AppText style={styles.count} numberOfLines={1} maxFontSizeMultiplier={MAX_FONT_SCALE}>
                {t("map.lockedTitle")}
              </AppText>
            </View>
          ) : (
            <ProgressLine open={open} total={section.total_tiles} thin />
          )}
        </View>
        {chance ? <Magnifier ready={chance === "ready"} onPress={chance === "ready" ? onGuess : onGuessWaiting} /> : null}
        <View pointerEvents="none">
          <SymbolView name={{ ios: "chevron.down", android: "keyboard_arrow_down" }} size={14} weight="bold" tintColor="rgba(255, 255, 255, 0.75)" />
        </View>
      </Animated.View>

      <Animated.View style={[styles.painting, { left: place.left, top: place.top }, paintingStyle]} pointerEvents={compact ? "none" : "box-none"}>
        <Animated.View style={[styles.sparks, sparksStyle]} pointerEvents="none">
          <Sparks />
        </Animated.View>
        <Pressable
          onPress={withButtonSound(onOpenPainting)}
          accessibilityRole="imagebutton"
          accessibilityLabel={t("map.enlarge")}
          accessibilityElementsHidden={compact}
          importantForAccessibility={compact ? "no-hide-descendants" : "auto"}
          hitSlop={8}
          style={({ pressed }) => [styles.thumbnail, pressed && styles.pressed]}
        >
          <TileMosaic
            rows={section.grid_rows}
            cols={section.grid_cols}
            width={box.width}
            height={box.height}
            tiles={waiting.length > 0 ? section.tiles.filter((tile) => !waiting.includes(tile.tile_index)) : section.tiles}
            fullImageUrl={section.painting.full_image_url}
            // The last tile's cloth is still to lift; a guessed painting has none left.
            revealed={revealed && (waiting.length === 0 || section.guessed_correctly)}
            liftTiles={section.guessed_correctly ? undefined : lifting}
            liftHoldMs={0}
            liftMs={LIFT_MS}
            onUrlExpired={onUrlExpired}
          />
        </Pressable>
        {lifting.length > 0 ? <Twinkles /> : null}
      </Animated.View>
    </Animated.View>
  );
}

/** How much of the painting is open: one bar, whatever the number of tiles, and the count beside it. */
function ProgressLine({ open, total, thin = false }: { open: number; total: number; thin?: boolean }) {
  const { t } = useTranslation();
  const share = total > 0 ? Math.min(1, Math.max(0, open / total)) : 0;
  const filled = useSharedValue(share);
  useEffect(() => {
    filled.value = withTiming(share, { duration: FILL_MS, easing: Easing.out(Easing.cubic) });
  }, [filled, share]);
  const fill = useAnimatedStyle(() => ({ width: `${filled.value * 100}%` }));
  return (
    <View style={styles.progressRow} pointerEvents="none" accessible accessibilityLabel={t("map.tilesOpen", { open, total })}>
      <View style={[styles.track, thin && styles.thinTrack]}>
        <Animated.View style={[styles.fill, fill]} />
      </View>
      <AppText style={styles.count} numberOfLines={1} maxFontSizeMultiplier={MAX_FONT_SCALE}>
        {t("map.progress", { open, total })}
      </AppText>
    </View>
  );
}

/** The guess on the small card: yellow, or faint while no tile is open. */
function Magnifier({ ready, onPress }: { ready: boolean; onPress: () => void }) {
  const { t } = useTranslation();
  return (
    <Pressable
      testID="card-guess"
      onPress={withButtonSound(onPress)}
      accessibilityRole="button"
      accessibilityLabel={t("section.guess")}
      accessibilityHint={ready ? undefined : t("section.guessNeedsTile")}
      hitSlop={6}
      style={({ pressed }) => [styles.magnifier, ready ? styles.guess : styles.faint, pressed && styles.pressed]}
    >
      <GuessGlyph size={20} color={ready ? darkMapColors.buttonText : "rgba(255, 255, 255, 0.6)"} />
    </Pressable>
  );
}

/** The guess's own sign, the same on both cards. */
function GuessGlyph({ size, color }: { size: number; color: string }) {
  return <SymbolView name={{ ios: "magnifyingglass", android: "search" }} size={size} weight="bold" tintColor={color} />;
}

/** Three small stars that light up around the painting as its new tiles open. */
function Twinkles() {
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      {TWINKLES.map((star, i) => (
        <Twinkle key={i} {...star} />
      ))}
    </View>
  );
}

type Star = { left: `${number}%`; top: `${number}%`; size: number; delay: number };
const TWINKLES: Star[] = [
  { left: "-7%", top: "16%", size: 15, delay: 180 },
  { left: "84%", top: "-5%", size: 18, delay: 320 },
  { left: "78%", top: "80%", size: 13, delay: 460 },
];

function Twinkle({ left, top, size, delay }: Star) {
  const light = useSharedValue(0);
  useEffect(() => {
    light.value = withDelay(delay, withSequence(withTiming(1, { duration: 220 }), withTiming(0, { duration: 420 })));
  }, [light, delay]);
  const style = useAnimatedStyle(() => ({ opacity: light.value, transform: [{ scale: 0.4 + 0.6 * light.value }] }));
  return (
    <Animated.View style={[styles.twinkle, { left, top }, style]}>
      <StarGlyph size={size} color={darkMapColors.spark} />
    </Animated.View>
  );
}

/** Under the progress: the guess (once a tile is open), what it needs, or the lock; nothing once the painting is known. */
function CardStatus({ section, theme, onGuess }: { section: JourneySection; theme: SectionTheme; onGuess: () => void }) {
  const { t } = useTranslation();

  if (section.status === "locked") {
    return (
      <Chip theme={theme} icon={<LockGlyph size={16} color={theme.bandEdge} />}>
        {t("map.lockedTitle")}
      </Chip>
    );
  }
  if (section.revealed) return null;
  if (section.can_guess) {
    return (
      <Pressable
        onPress={withButtonSound(onGuess)}
        accessibilityRole="button"
        // Else the magnifier's own name is read first: "Search, Guess the Painting".
        accessibilityLabel={t("section.guess")}
        hitSlop={8}
        style={({ pressed }) => [styles.chip, styles.guess, pressed && styles.pressed]}
      >
        <GuessGlyph size={16} color={darkMapColors.buttonText} />
        <AppText style={[styles.chipText, styles.guessText]} numberOfLines={1} maxFontSizeMultiplier={MAX_FONT_SCALE}>
          {t("section.guess")}
        </AppText>
      </Pressable>
    );
  }
  return <Chip theme={theme}>{t("section.guessNeedsTile")}</Chip>;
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

/** White light over the section's colour: brighter at the top, and a cloud low on the right. Drawn once: a smaller card shows less of it. */
function CardLight() {
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <Svg width="100%" height={WIDE_HEIGHT}>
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
    <Svg width={26} height={24} viewBox="0 0 26 24" >
      <Line x1={15} y1={3} x2={20} y2={11} stroke={darkMapColors.spark} strokeWidth={4.5} strokeLinecap="round" />
      <Line x1={3} y1={15} x2={12} y2={18} stroke={darkMapColors.spark} strokeWidth={4.5} strokeLinecap="round" />
    </Svg>
  );
}

const styles = StyleSheet.create({
  veil: { position: "absolute", top: 0, left: 0, right: 0, backgroundColor: darkMapColors.background },
  card: { position: "absolute", top: CARD_TOP, left: spacing.lg, right: spacing.lg, overflow: "hidden", borderRadius: CARD_RADIUS, borderBottomWidth: CARD_EDGE },
  cloud: { position: "absolute", right: 0, bottom: 0 },

  wide: { position: "absolute", left: spacing.xl, top: 0, height: WIDE_HEIGHT - CARD_EDGE, justifyContent: "center", gap: 5 },
  eyebrowRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm, minHeight: 18 },
  eyebrow: {
    flexShrink: 1,
    fontFamily: playFonts.bodyBold,
    fontSize: 13,
    lineHeight: 18,
    letterSpacing: 1.6,
    textTransform: "uppercase",
    color: "rgba(255, 255, 255, 0.82)",
  },
  title: { fontFamily: playFonts.bodyBold, fontSize: 27, lineHeight: 33, color: "#FFFFFF" },
  longTitle: { fontSize: 20, lineHeight: 24 },
  artist: { fontFamily: playFonts.body, fontSize: 15, lineHeight: 20, color: "rgba(255, 255, 255, 0.88)" },

  compact: {
    position: "absolute",
    left: COMPACT_INSET + COMPACT_PAINTING + spacing.md,
    right: 14,
    top: 0,
    height: COMPACT_HEIGHT - CARD_EDGE,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  compactText: { flex: 1, gap: 3 },
  compactTitle: { fontFamily: playFonts.bodyBold, fontSize: 18, lineHeight: 23, color: "#FFFFFF" },
  lockedRow: { flexDirection: "row", alignItems: "center", gap: 6 },

  progressRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  track: { flex: 1, height: 10, borderRadius: 5, overflow: "hidden", backgroundColor: "rgba(0, 0, 0, 0.26)" },
  thinTrack: { height: 6, borderRadius: 3 },
  fill: { height: "100%", borderRadius: 5, backgroundColor: darkMapColors.spark },
  count: { fontFamily: playFonts.bodyBold, fontSize: 14, lineHeight: 18, color: "rgba(255, 255, 255, 0.92)", fontVariant: ["tabular-nums"] },

  painting: { position: "absolute" },
  sparks: { position: "absolute", left: -30, top: -6 },
  twinkle: { position: "absolute" },
  thumbnail: {
    padding: THUMBNAIL.frame,
    borderRadius: 8,
    backgroundColor: darkMapColors.frame,
    borderBottomWidth: THUMBNAIL.edge,
    borderBottomColor: darkMapColors.frameShade,
  },

  chip: {
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    height: CHIP,
    maxWidth: "100%",
    paddingHorizontal: spacing.lg,
    borderRadius: CHIP / 2,
    borderBottomWidth: CHIP_EDGE,
  },
  quietChip: { backgroundColor: darkMapColors.chip, borderBottomColor: darkMapColors.chipEdge },
  guess: { backgroundColor: guessChipColors.face, borderBottomColor: guessChipColors.edge },
  chipText: { flexShrink: 1, fontFamily: playFonts.bodyBold, fontSize: 14, lineHeight: 18 },
  guessText: { color: darkMapColors.buttonText },
  magnifier: {
    width: MAGNIFIER,
    height: MAGNIFIER,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: MAGNIFIER / 2,
    borderBottomWidth: CHIP_EDGE,
  },
  faint: { backgroundColor: "rgba(255, 255, 255, 0.18)", borderBottomColor: "rgba(0, 0, 0, 0.18)" },
  skip: { alignSelf: "flex-start", minHeight: CHIP, justifyContent: "center" },
  skipText: { fontFamily: playFonts.bodyBold, fontSize: 15, lineHeight: 20, color: "#FFFFFF", textDecorationLine: "underline" },
  pressed: { transform: [{ scale: 0.97 }], opacity: 0.9 },
});
