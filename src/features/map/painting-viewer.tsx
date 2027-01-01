import { useAudioPlayer } from "expo-audio";
import ShareIcon from "lucide-react-native/icons/share";
import { type ReactNode, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { ActivityIndicator, Modal, ScrollView, StyleSheet, useWindowDimensions, View } from "react-native";
import Animated, {
  FadeIn,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import type { JourneySection } from "@/api/types";
import { AppText } from "@/components/app-text";
import { Button } from "@/components/button";
import { Chunky } from "@/components/chunky";
import { Confetti } from "@/components/confetti";
import type { SectionTheme } from "@/features/map/section-theme";
import { TileMosaic } from "@/features/map/tile-mosaic";
import { Laurel, PlaqueFace, Sparkle, Spotlight, SPOTLIGHT_ASPECT, TopGlow, VELVET_ROPE_ASPECT, VelvetRope } from "@/features/painting/art";
import { artistLine, cardContent } from "@/features/painting/facts";
import { estimateLines, FRAME_INSET, paintingBox } from "@/features/painting/layout";
import { CloseButton, FactCard, GoldFrame, MAX_FONT_SCALE, MuseumLine, TOP_BUTTON } from "@/features/painting/parts";
import { useSoundEnabled } from "@/features/settings/sound-setting";
import { type ShareMoment, useSharePainting } from "@/features/share/use-share-painting";
import { colors, darkMapColors, paintingScreenColors, playFonts, spacing } from "@/theme";

const TOP_HEIGHT = TOP_BUTTON + spacing.md;
const MAX_CONTENT_WIDTH = 520;
const LAUREL = 34;
const SPARKLE = 26;
/** Spotlight: as wide as the frame, up to this; the frame's top edge is this far (in its 164-high drawing) below its top. */
const SPOTLIGHT_MAX = 340;
const SPOTLIGHT_OVER = 50;
const ROPE_MAX = 300;
const GAP = spacing.md;
/** The light's part over the frame, at its widest: the room is set before the frame's width is known. */
const SPOTLIGHT_OVER_MAX = (SPOTLIGHT_OVER / 164) * SPOTLIGHT_MAX * SPOTLIGHT_ASPECT;
/** The plaque around its text: its margin, padding and the gap between the two lines. */
const PLAQUE_CHROME = spacing.sm + 2 * spacing.md + 2;
/** The footer over the safe area: its padding and the button with its edge. */
const FOOTER = spacing.md + 56 + 6;
/** The covered painting is seen for a moment before its covers lift. */
const UNVEIL_DELAY_MS = 600;
/** The confetti bursts once the viewer has faded in, just before the covers lift (at every win, covered or not). */
const CONFETTI_DELAY_MS = 250;
/** What comes after the covers (the name, the facts, Share) fades in this long after the viewer opens. */
const AFTER_COVERS_MS = 900;
const VICTORY = require("../../../assets/audio/bolum_zaferi.wav");

type PaintingViewerProps = {
  section: JourneySection | undefined;
  /** 1-based position on the map: the level over the painting. null: "Learn the Basics" stands there. */
  number: number | null;
  theme: SectionTheme;
  visible: boolean;
  /** The painting has just been won (a correct guess, or the last tile): it opens covered, confetti bursts and every cover lifts. */
  unveiling: boolean;
  /** Opened at the moment the painting was won: "Painting unlocked!", and a Share button (specs/029) when online. */
  moment: ShareMoment | null;
  /** Sharing needs the connection. */
  canShare: boolean;
  onClose: () => void;
  onUrlExpired: () => void;
};

/**
 * The painting on the map, full screen (specs/032-painting-screens): "LEVEL n" between laurels, at the
 * moment it is won "Painting unlocked!", the painting in gold under a light from above, a cream plaque with
 * its name, the museum and a velvet rope; its facts below, a scroll away. "Continue" closes. A painting not
 * yet revealed shows as far as it is open, under "Painting ?".
 */
export function PaintingViewer({ section, visible, ...props }: PaintingViewerProps) {
  if (!section) return null;
  return (
    <Modal visible={visible} transparent animationType="fade" statusBarTranslucent onRequestClose={props.onClose}>
      <ViewerContent section={section} {...props} />
    </Modal>
  );
}

type ViewerContentProps = Omit<PaintingViewerProps, "section" | "visible"> & { section: JourneySection };

/** Mounted each time the modal opens, so every unveiling starts covered. */
function ViewerContent({ section, number, theme, unveiling, moment, canShare, onClose, onUrlExpired }: ViewerContentProps) {
  const { t } = useTranslation();
  const { width, height, fontScale } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [covered, setCovered] = useState(unveiling);
  const sharing = useSharePainting();
  const soundOn = useSoundEnabled();
  const victory = useAudioPlayer(VICTORY);

  // The victory sound with the confetti, when the last step wins the painting. A correct guess has just
  // played it as its popup closed: not twice.
  useEffect(() => {
    if (moment?.kind !== "complete" || !soundOn) return;
    const timeout = setTimeout(() => {
      try {
        victory
          .seekTo(0)
          .then(() => victory.play())
          .catch(() => undefined);
      } catch {
        // A missed sound is fine, a crash is not.
      }
    }, CONFETTI_DELAY_MS);
    return () => clearTimeout(timeout);
    // Once per opening, not again when the sound switch changes.
  }, [moment?.kind]);

  useEffect(() => {
    if (!unveiling) return;
    const timeout = setTimeout(() => setCovered(false), UNVEIL_DELAY_MS);
    return () => clearTimeout(timeout);
  }, [unveiling]);

  const { painting } = section;
  const revealed = section.revealed && !covered;
  const content = revealed ? cardContent(painting) : null;
  const after = unveiling ? FadeIn.delay(AFTER_COVERS_MS).duration(400) : undefined;

  const contentWidth = Math.min(width, MAX_CONTENT_WIDTH) - 2 * spacing.xl;
  const ropeWidth = Math.min(ROPE_MAX, contentWidth);
  // Sized for the texts it ends with, so the painting keeps its size as the covers lift.
  const rest = restHeight({
    scale: Math.min(fontScale, MAX_FONT_SCALE),
    contentWidth,
    ropeHeight: ropeWidth * VELVET_ROPE_ASPECT,
    heading: moment ? t("painting.unlocked") : null,
    name: section.revealed ? (painting.title ?? t("map.unknownPainting")) : t("map.unknownPainting"),
    byline: section.revealed ? artistLine(painting.artist, painting.year, t) : t("map.tilesOpen", { open: section.tiles_open, total: section.total_tiles }),
    museum: section.revealed ? painting.museum : null,
  });
  const footerBottom = Math.max(insets.bottom, spacing.lg);
  const box = paintingBox(painting, {
    width: contentWidth - 2 * (SPARKLE + spacing.xs),
    height: height - insets.top - footerBottom - rest,
  });
  const framed = { width: box.width + FRAME_INSET, height: box.height + FRAME_INSET };
  const spotWidth = Math.min(SPOTLIGHT_MAX, framed.width * 1.1);
  const spotHeight = spotWidth * SPOTLIGHT_ASPECT;
  const spotOver = (SPOTLIGHT_OVER / 164) * spotHeight;

  const name = revealed ? (painting.title ?? t("map.unknownPainting")) : t("map.unknownPainting");
  const byline = revealed
    ? artistLine(painting.artist, painting.year, t)
    : t("map.tilesOpen", { open: section.tiles_open, total: section.total_tiles });

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      {/* The share card, drawn only while it is captured, under everything else. */}
      {sharing.card}
      <View pointerEvents="none" style={styles.glow}>
        <TopGlow width={width} height={height * 0.45} />
      </View>
      <View style={styles.top}>
        <CloseButton onPress={onClose} />
        {moment && canShare && !covered ? (
          <Animated.View entering={after}>
            <Chunky
              color={darkMapColors.button}
              edgeColor={darkMapColors.buttonEdge}
              depth={4}
              radius={TOP_BUTTON / 2}
              faceStyle={styles.shareButton}
              disabled={sharing.busy}
              onPress={() => sharing.share({ ...moment, section, number, theme })}
              accessibilityLabel={t("share.button")}
            >
              {sharing.busy ? (
                <ActivityIndicator color={darkMapColors.buttonIcon} />
              ) : (
                <ShareIcon size={20} strokeWidth={3} color={darkMapColors.buttonIcon} />
              )}
              <AppText style={styles.shareLabel} numberOfLines={1} maxFontSizeMultiplier={1.2}>
                {t("share.button")}
              </AppText>
            </Chunky>
          </Animated.View>
        ) : null}
      </View>

      <ScrollView style={styles.scroll} contentContainerStyle={[styles.content, { width: contentWidth + 2 * spacing.xl }]} showsVerticalScrollIndicator={false}>
        <View style={styles.levelRow}>
          <Laurel width={LAUREL} side="left" />
          <AppText style={styles.level} numberOfLines={1} adjustsFontSizeToFit maxFontSizeMultiplier={1.2} accessibilityRole="header">
            {number === null ? t("basics.title") : t("map.level", { n: number })}
          </AppText>
          <Laurel width={LAUREL} side="right" />
        </View>
        {moment ? (
          <AppText style={styles.unlocked} maxFontSizeMultiplier={MAX_FONT_SCALE}>
            {t("painting.unlocked")}
          </AppText>
        ) : null}

        <View style={[styles.stage, { paddingTop: spotOver }]}>
          <View pointerEvents="none" style={[styles.spotlight, { marginLeft: -spotWidth / 2 }]}>
            <Spotlight width={spotWidth} />
          </View>
          <View style={styles.paintingRow}>
            <Twinkle style={styles.sparkleLeft} delay={0} />
            <View accessible accessibilityRole="image" accessibilityLabel={name}>
              <GoldFrame>
                <TileMosaic
                  rows={section.grid_rows}
                  cols={section.grid_cols}
                  width={box.width}
                  height={box.height}
                  tiles={section.tiles}
                  fullImageUrl={painting.full_image_url}
                  revealed={revealed}
                  onUrlExpired={onUrlExpired}
                />
              </GoldFrame>
            </View>
            <Twinkle style={styles.sparkleRight} delay={700} />
          </View>
        </View>

        <Plaque>
          {/* While the covers are on, the plaque keeps its place but says nothing yet. */}
          <Animated.View key={covered ? "covered" : "open"} entering={covered ? undefined : after} style={[styles.plaqueText, covered && styles.hidden]}>
            <AppText style={styles.plaqueTitle} maxFontSizeMultiplier={MAX_FONT_SCALE}>
              {name}
            </AppText>
            {byline ? (
              <AppText style={styles.plaqueByline} maxFontSizeMultiplier={MAX_FONT_SCALE}>
                {byline}
              </AppText>
            ) : null}
          </Animated.View>
        </Plaque>
        {revealed && painting.museum ? (
          <Animated.View entering={after}>
            <MuseumLine museum={painting.museum} color={darkMapColors.text} />
          </Animated.View>
        ) : null}
        <View style={{ height: ropeWidth * VELVET_ROPE_ASPECT }}>
          <VelvetRope width={ropeWidth} />
        </View>
        {content ? (
          <Animated.View entering={after} style={styles.facts}>
            <FactCard content={content} />
          </Animated.View>
        ) : null}
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: footerBottom }]}>
        <Button title={t("painting.continue")} variant="secondary" onPress={onClose} />
      </View>

      {/* Every win celebrates: the last step of a painting guessed before has no covers to lift, but is won all the same. */}
      {unveiling || moment ? <Confetti x={width / 2} y={insets.top + TOP_HEIGHT + (moment ? 140 : 96) + spotOver + framed.height / 2} delay={CONFETTI_DELAY_MS} /> : null}

    </View>
  );
}

type RestInput = {
  /** The text size setting, capped as the texts cap it. */
  scale: number;
  contentWidth: number;
  ropeHeight: number;
  heading: string | null;
  name: string;
  byline: string | null;
  museum: string | null | undefined;
};

/**
 * The first screenful's height besides the painting, so the whole rope shows above the button: the top bar,
 * the level and heading, the light over the frame, the plaque and the museum (as many lines as they will
 * take), the rope, the footer, the gaps. The facts are a scroll away. A small screen scrolls sooner.
 */
export function restHeight({ scale, contentWidth, ropeHeight, heading, name, byline, museum }: RestInput): number {
  const plaqueWidth = contentWidth - 2 * spacing.xl;
  const museumWidth = contentWidth - 2 * spacing.lg - 24 - spacing.sm;
  const lines = (text: string, size: number, lineHeight: number, textWidth: number) =>
    estimateLines(text, size * scale, textWidth) * lineHeight * scale;
  return (
    TOP_HEIGHT +
    spacing.sm + 34 * Math.min(scale, 1.2) +
    (heading ? GAP + lines(heading, 32, 38, contentWidth) : 0) +
    GAP + SPOTLIGHT_OVER_MAX +
    GAP + PLAQUE_CHROME + lines(name, 26, 31, plaqueWidth) + (byline ? lines(byline, 17, 22, plaqueWidth) : 0) +
    (museum ? GAP + Math.max(24, lines(museum, 17, 23, museumWidth)) : 0) +
    GAP + ropeHeight +
    FOOTER +
    spacing.sm
  );
}

/** The cream plaque under the painting; its face is drawn to whatever size the text needs. */
function Plaque({ children }: { children: ReactNode }) {
  const [size, setSize] = useState({ width: 0, height: 0 });
  return (
    <View style={styles.plaque} onLayout={(event) => setSize(event.nativeEvent.layout)}>
      {size.width > 0 ? (
        <View pointerEvents="none" style={StyleSheet.absoluteFill}>
          <PlaqueFace width={size.width} height={size.height} />
        </View>
      ) : null}
      {children}
    </View>
  );
}

/** A gold sparkle beside the painting, twinkling softly; still with Reduce Motion on. */
function Twinkle({ style, delay }: { style: object; delay: number }) {
  const reduceMotion = useReducedMotion();
  const pulse = useSharedValue(1);
  useEffect(() => {
    if (reduceMotion) return;
    pulse.value = withDelay(delay, withRepeat(withSequence(withTiming(0.55, { duration: 900 }), withTiming(1, { duration: 900 })), -1));
  }, [reduceMotion, delay, pulse]);
  const animated = useAnimatedStyle(() => ({ opacity: pulse.value, transform: [{ scale: 0.85 + 0.15 * pulse.value }] }));
  return (
    <Animated.View pointerEvents="none" style={[style, animated]}>
      <Sparkle size={SPARKLE} />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  glow: { position: "absolute", top: 0, left: 0, right: 0 },
  top: { height: TOP_HEIGHT, flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: spacing.lg },
  shareButton: { minHeight: TOP_BUTTON, flexDirection: "row", alignItems: "center", gap: spacing.sm, paddingHorizontal: spacing.lg },
  shareLabel: { fontFamily: playFonts.heading, fontSize: 18, lineHeight: 24, color: darkMapColors.buttonText },
  scroll: { flex: 1 },
  // The scroll clips at its top: the level row starts a little under the top bar, never pulled up into it.
  content: { alignSelf: "center", alignItems: "center", gap: spacing.md, paddingHorizontal: spacing.xl, paddingTop: spacing.sm, paddingBottom: spacing.lg },
  levelRow: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: spacing.md },
  level: { flexShrink: 1, fontFamily: playFonts.heading, fontSize: 28, lineHeight: 34, letterSpacing: 1, color: colors.yellow, textAlign: "center" },
  unlocked: { fontFamily: playFonts.heading, fontSize: 32, lineHeight: 38, color: colors.text, textAlign: "center" },
  stage: { alignSelf: "stretch", alignItems: "center" },
  spotlight: { position: "absolute", top: 0, left: "50%" },
  paintingRow: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: spacing.xs },
  sparkleLeft: { alignSelf: "flex-start", marginTop: spacing.xl },
  sparkleRight: { alignSelf: "flex-start", marginTop: spacing.xs },
  plaque: { minWidth: "70%", maxWidth: "100%", paddingHorizontal: spacing.xl, paddingVertical: spacing.md, marginTop: spacing.sm },
  plaqueText: { alignItems: "center", gap: 2 },
  hidden: { opacity: 0 },
  plaqueTitle: { fontFamily: playFonts.heading, fontSize: 26, lineHeight: 31, color: paintingScreenColors.plaqueText, textAlign: "center" },
  plaqueByline: { fontFamily: playFonts.bodyBold, fontSize: 17, lineHeight: 22, color: paintingScreenColors.plaqueSubtext, textAlign: "center" },
  footer: { gap: spacing.xs, paddingHorizontal: spacing.xl, paddingTop: spacing.md, backgroundColor: colors.background },
  facts: { alignSelf: "stretch", marginTop: spacing.sm },
});
