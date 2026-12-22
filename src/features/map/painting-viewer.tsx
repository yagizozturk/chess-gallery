import ArrowRight from "lucide-react-native/icons/arrow-right";
import BookOpen from "lucide-react-native/icons/book-open";
import ShareIcon from "lucide-react-native/icons/share";
import { type ReactNode, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { ActivityIndicator, Modal, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from "react-native";
import Animated, {
  FadeIn,
  FadeOut,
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
import { FRAME_INSET, paintingBox } from "@/features/painting/layout";
import { PaintingDetail } from "@/features/painting/painting-detail";
import { CloseButton, GoldFrame, MAX_FONT_SCALE, MuseumLine, TOP_BUTTON } from "@/features/painting/parts";
import { type ShareMoment, useSharePainting } from "@/features/share/use-share-painting";
import { withButtonSound } from "@/features/sound/button-sound";
import { colors, darkMapColors, paintingScreenColors, playFonts, spacing } from "@/theme";

const TOP_HEIGHT = TOP_BUTTON + spacing.xl;
const MAX_CONTENT_WIDTH = 520;
const LAUREL = 34;
const SPARKLE = 26;
/** Spotlight: as wide as the frame, up to this; the frame's top edge is this far (in its 164-high drawing) below its top. */
const SPOTLIGHT_MAX = 340;
const SPOTLIGHT_OVER = 50;
const ROPE_MAX = 300;
/**
 * Everything on the screen but the painting, for its size: the top bar, the level and heading, the light
 * over the frame, the plaque, the museum, the rope, the buttons, the gaps. A smaller screen scrolls.
 */
const RESERVED = { base: 440, heading: 44 };
/** The covered painting is seen for a moment before its covers lift. */
const UNVEIL_DELAY_MS = 600;
/** The confetti bursts once the viewer has faded in, just before the covers lift. */
const CONFETTI_DELAY_MS = 250;
/** What comes after the covers (the name, Explore, Share) fades in this long after the viewer opens. */
const AFTER_COVERS_MS = 900;

type PaintingViewerProps = {
  section: JourneySection | undefined;
  /** 1-based position on the map: the level over the painting. */
  number: number;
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
 * its name, the museum and a velvet rope. "Explore the painting" opens "Behind the painting" over it;
 * "Continue" closes. A painting not yet revealed shows as far as it is open, under "Painting ?".
 */
export function PaintingViewer({ section, visible, onClose, ...props }: PaintingViewerProps) {
  const [story, setStory] = useState(false);
  // Every opening starts on the painting.
  useEffect(() => {
    if (!visible) setStory(false);
  }, [visible]);
  if (!section) return null;
  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      // Android's back: from the story to the painting, then away.
      onRequestClose={story ? () => setStory(false) : onClose}
    >
      <ViewerContent section={section} story={story} onStory={setStory} onClose={onClose} {...props} />
    </Modal>
  );
}

type ViewerContentProps = Omit<PaintingViewerProps, "section" | "visible"> & {
  section: JourneySection;
  story: boolean;
  onStory: (open: boolean) => void;
};

/** Mounted each time the modal opens, so every unveiling starts covered. */
function ViewerContent({ section, number, theme, unveiling, moment, canShare, story, onStory, onClose, onUrlExpired }: ViewerContentProps) {
  const { t } = useTranslation();
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [covered, setCovered] = useState(unveiling);
  const sharing = useSharePainting();

  useEffect(() => {
    if (!unveiling) return;
    const timeout = setTimeout(() => setCovered(false), UNVEIL_DELAY_MS);
    return () => clearTimeout(timeout);
  }, [unveiling]);

  const { painting } = section;
  const revealed = section.revealed && !covered;
  const content = section.revealed ? cardContent(painting) : null;
  const canExplore = revealed && content !== null;
  // Kept from the start while the covers lift, so nothing jumps when it appears.
  const exploreSpace = section.revealed && content !== null;
  const after = unveiling ? FadeIn.delay(AFTER_COVERS_MS).duration(400) : undefined;

  const contentWidth = Math.min(width, MAX_CONTENT_WIDTH) - 2 * spacing.xl;
  const reserved = RESERVED.base + (moment ? RESERVED.heading : 0);
  const box = paintingBox(painting, {
    width: contentWidth - 2 * (SPARKLE + spacing.xs),
    height: height - insets.top - insets.bottom - reserved,
  });
  const framed = { width: box.width + FRAME_INSET, height: box.height + FRAME_INSET };
  const spotWidth = Math.min(SPOTLIGHT_MAX, framed.width * 1.1);
  const spotHeight = spotWidth * SPOTLIGHT_ASPECT;
  const spotOver = (SPOTLIGHT_OVER / 164) * spotHeight;
  const ropeWidth = Math.min(ROPE_MAX, contentWidth);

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
          <AppText style={styles.level} maxFontSizeMultiplier={1.2} accessibilityRole="header">
            {t("map.level", { n: number })}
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
            <Pressable
              disabled={!canExplore}
              onPress={withButtonSound(() => onStory(true))}
              accessibilityRole={canExplore ? "button" : "image"}
              accessibilityLabel={canExplore ? t("painting.explore") : name}
            >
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
            </Pressable>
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
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, spacing.lg) }]}>
        {exploreSpace ? (
          <>
            <View style={styles.exploreSpace}>
              {canExplore ? (
                <Animated.View entering={after}>
                  <Button
                    title={t("painting.explore")}
                    variant="secondary"
                    icon={<BookOpen size={22} strokeWidth={2.6} color={colors.text} />}
                    onPress={() => onStory(true)}
                  />
                </Animated.View>
              ) : null}
            </View>
            <ContinueLink onPress={onClose} />
          </>
        ) : (
          <Button title={t("painting.continue")} variant="secondary" onPress={onClose} />
        )}
      </View>

      {unveiling ? <Confetti x={width / 2} y={insets.top + TOP_HEIGHT + (moment ? 140 : 96) + spotOver + framed.height / 2} delay={CONFETTI_DELAY_MS} /> : null}

      {story && canExplore ? (
        <Animated.View entering={FadeIn.duration(200)} exiting={FadeOut.duration(150)} style={StyleSheet.absoluteFill}>
          <PaintingDetail
            title={t("painting.storyTitle")}
            painting={painting}
            renderPainting={(size) => (
              <TileMosaic
                rows={section.grid_rows}
                cols={section.grid_cols}
                width={size.width}
                height={size.height}
                tiles={section.tiles}
                fullImageUrl={painting.full_image_url}
                revealed
                onUrlExpired={onUrlExpired}
              />
            )}
            buttonTitle={t("painting.backToPainting")}
            onClose={() => onStory(false)}
          />
        </Animated.View>
      ) : null}
    </View>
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

/** "Continue →" under the main button: closes, as the close button does. */
function ContinueLink({ onPress }: { onPress: () => void }) {
  const { t } = useTranslation();
  return (
    <Pressable
      onPress={withButtonSound(onPress)}
      accessibilityRole="button"
      hitSlop={8}
      style={({ pressed }) => [styles.continue, pressed && styles.pressed]}
    >
      <AppText style={styles.continueText} maxFontSizeMultiplier={MAX_FONT_SCALE}>
        {t("painting.continue")}
      </AppText>
      <ArrowRight size={22} strokeWidth={3} color={colors.text} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  glow: { position: "absolute", top: 0, left: 0, right: 0 },
  top: { height: TOP_HEIGHT, flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: spacing.lg },
  shareButton: { minHeight: TOP_BUTTON, flexDirection: "row", alignItems: "center", gap: spacing.sm, paddingHorizontal: spacing.lg },
  shareLabel: { fontFamily: playFonts.heading, fontSize: 18, lineHeight: 24, color: darkMapColors.buttonText },
  scroll: { flex: 1 },
  content: { alignSelf: "center", alignItems: "center", gap: spacing.md, paddingHorizontal: spacing.xl, paddingBottom: spacing.lg },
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
  exploreSpace: { minHeight: 62 },
  continue: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: spacing.sm, minHeight: 44 },
  continueText: { fontFamily: playFonts.heading, fontSize: 20, lineHeight: 26, color: colors.text },
  pressed: { opacity: 0.7 },
});
