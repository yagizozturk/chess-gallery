import Info from "lucide-react-native/icons/info";
import ShareIcon from "lucide-react-native/icons/share";
import X from "lucide-react-native/icons/x";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { ActivityIndicator, Modal, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from "react-native";
import Animated, { FadeIn, FadeOut } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import type { JourneySection } from "@/api/types";
import { AppText } from "@/components/app-text";
import { Chunky } from "@/components/chunky";
import { Confetti } from "@/components/confetti";
import { panelEntering } from "@/components/popup-motion";
import { fitPainting } from "@/features/map/layout";
import { StillBackdrop } from "@/features/map/map-backdrop";
import type { SectionTheme } from "@/features/map/section-theme";
import { TileMosaic } from "@/features/map/tile-mosaic";
import { type ShareMoment, useSharePainting } from "@/features/share/use-share-painting";
import { withButtonSound } from "@/features/sound/button-sound";
import { darkMapColors, playFonts, spacing } from "@/theme";

const FRAME = 14;
const FRAME_EDGE = 6;
const TOP_HEIGHT = 64;
const BUTTON = 44;
/** Above the painting: name, artist and museum. */
const CAPTION_HEIGHT = 104;
/** The plinth under the painting: a narrow slab, a wider one, and the base with the level on it. */
const PLINTH = { slab: 16, ledge: 14, base: 92 };
const PLINTH_HEIGHT = PLINTH.slab + PLINTH.ledge + PLINTH.base;
/** The covered painting is seen for a moment before its covers lift. */
const UNVEIL_DELAY_MS = 600;
/** The confetti bursts once the viewer has faded in, just before the covers lift. */
const CONFETTI_DELAY_MS = 250;
/** Where it bursts from: the middle, a little above, about where the painting is. */
const CONFETTI_Y = 0.45;
/** "About the painting" under the plinth: the button, its edge, and the gap above it. */
const ABOUT_BUTTON = 48;
const ABOUT_DEPTH = 5;
const ABOUT_SPACE = ABOUT_BUTTON + ABOUT_DEPTH + spacing.lg;

type PaintingViewerProps = {
  section: JourneySection | undefined;
  /** 1-based position on the map: the level on the plinth. */
  number: number;
  theme: SectionTheme;
  visible: boolean;
  /** The painting has just been won (a correct guess, or the last tile): it opens covered, confetti bursts and every cover lifts. */
  unveiling: boolean;
  /** Opened at the moment the painting was won: a Share button at the top right (specs/029). */
  share: ShareMoment | null;
  /** The player's brushes, for the share card. */
  coins: number;
  onClose: () => void;
  onUrlExpired: () => void;
};

/**
 * The painting as large as the screen allows, as far as the player has opened it, standing on a plinth
 * in its section's colour. A tap closes it; once revealed, a tap on the painting shows its description.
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
function ViewerContent({ section, number, theme, unveiling, share, coins, onClose, onUrlExpired }: ViewerContentProps) {
  const { t } = useTranslation();
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [covered, setCovered] = useState(unveiling);
  const [about, setAbout] = useState(false);
  const sharing = useSharePainting();

  useEffect(() => {
    if (!unveiling) return;
    const timeout = setTimeout(() => setCovered(false), UNVEIL_DELAY_MS);
    return () => clearTimeout(timeout);
  }, [unveiling]);

  const { painting } = section;
  const revealed = section.revealed && !covered;
  // Room for the button is kept from the start (while the covers lift too), so the painting does not jump.
  const aboutSpace = painting.description ? ABOUT_SPACE : 0;
  const box = fitPainting(
    painting,
    width - (FRAME + spacing.xl) * 2,
    height - insets.top - insets.bottom - TOP_HEIGHT - CAPTION_HEIGHT - PLINTH_HEIGHT - FRAME * 2 - FRAME_EDGE - aboutSpace - spacing.xl,
  );
  const framed = box.width + 2 * FRAME;
  const origin = [painting.year, painting.museum].filter(Boolean).join(" · ");
  const description = revealed ? painting.description : null;

  return (
    <Pressable style={[styles.root, { paddingTop: insets.top, paddingBottom: insets.bottom }]} onPress={onClose} accessibilityLabel={t("common.close")}>
      {/* The share card, drawn only while it is captured, under everything else. */}
      {sharing.card}
      <StillBackdrop />
      <View style={styles.top}>
        <View style={styles.close}>
          <X size={24} strokeWidth={3} color={darkMapColors.buttonIcon} />
        </View>
        {share && !covered ? (
          <Animated.View entering={FadeIn.delay(unveiling ? 900 : 0).duration(400)}>
            <Chunky
              color={darkMapColors.button}
              edgeColor={darkMapColors.buttonEdge}
              depth={3}
              radius={BUTTON / 2}
              faceStyle={styles.shareButton}
              disabled={sharing.busy}
              onPress={() => sharing.share({ ...share, section, number, theme, coins })}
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
      <View style={styles.captionSpace}>
        {covered ? null : (
          <Animated.View entering={unveiling ? FadeIn.duration(500) : undefined} style={styles.caption}>
            <AppText style={styles.title} numberOfLines={2} maxFontSizeMultiplier={1.2}>
              {painting.title ?? t("map.unknownPainting")}
            </AppText>
            <AppText style={styles.artist} numberOfLines={1} maxFontSizeMultiplier={1.2}>
              {painting.artist ?? t("map.tilesOpen", { open: section.tiles_open, total: section.total_tiles })}
            </AppText>
            {origin ? (
              <AppText style={styles.origin} numberOfLines={1} maxFontSizeMultiplier={1.2}>
                {origin}
              </AppText>
            ) : null}
          </Animated.View>
        )}
      </View>
      <View style={styles.stage}>
        <Pressable
          style={styles.frame}
          disabled={!description}
          onPress={withButtonSound(() => setAbout(true))}
          accessibilityRole={description ? "button" : undefined}
          accessibilityLabel={description ? t("map.aboutPainting") : undefined}
        >
          <View style={styles.canvas}>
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
          </View>
        </Pressable>
        <View style={[styles.slab, { width: framed * 0.5, backgroundColor: theme.accentDark }]} />
        <View style={[styles.ledge, { width: Math.min(width - spacing.lg * 2, framed * 0.8), backgroundColor: theme.accent }]} />
        <View style={[styles.base, { width: Math.min(width - spacing.xl * 2, framed * 0.72), backgroundColor: theme.accentDark }]}>
          <AppText style={styles.level} maxFontSizeMultiplier={1.2}>
            {t("map.level", { n: number })}
          </AppText>
        </View>
        {aboutSpace > 0 ? (
          <View style={styles.aboutSpace}>
            {description ? (
              <Animated.View entering={FadeIn.delay(unveiling ? 900 : 0).duration(400)}>
                <Chunky
                  color={darkMapColors.button}
                  edgeColor={darkMapColors.buttonEdge}
                  depth={ABOUT_DEPTH}
                  radius={ABOUT_BUTTON / 2}
                  faceStyle={styles.aboutButton}
                  onPress={() => setAbout(true)}
                  accessibilityLabel={t("map.aboutPainting")}
                >
                  <Info size={20} strokeWidth={3} color={darkMapColors.buttonIcon} />
                  <AppText style={styles.aboutLabel} numberOfLines={1} maxFontSizeMultiplier={1.2}>
                    {t("map.aboutPainting")}
                  </AppText>
                </Chunky>
              </Animated.View>
            ) : null}
          </View>
        ) : null}
      </View>
      {unveiling ? <Confetti x={width / 2} y={height * CONFETTI_Y} delay={CONFETTI_DELAY_MS} /> : null}
      {about && description ? (
        <AboutPanel title={t("map.aboutPainting")} text={description} accent={theme.accent} maxHeight={height * 0.6} onClose={() => setAbout(false)} />
      ) : null}
    </Pressable>
  );
}

type AboutPanelProps = { title: string; text: string; accent: string; maxHeight: number; onClose: () => void };

/** The painting's description over the viewer, from the bottom. A tap anywhere hides it again. */
function AboutPanel({ title, text, accent, maxHeight, onClose }: AboutPanelProps) {
  const insets = useSafeAreaInsets();
  return (
    <Animated.View entering={FadeIn.duration(200)} exiting={FadeOut.duration(150)} style={styles.aboutBackdrop}>
      <Pressable style={[styles.aboutRoot, { paddingBottom: insets.bottom + spacing.xl }]} onPress={onClose}>
        <Animated.View entering={panelEntering} style={[styles.aboutCard, { maxHeight, borderColor: accent }]}>
          <AppText style={styles.aboutTitle} maxFontSizeMultiplier={1.2}>
            {title}
          </AppText>
          <ScrollView style={styles.aboutScroll} showsVerticalScrollIndicator={false}>
            <Pressable onPress={onClose}>
              <AppText style={styles.aboutText} maxFontSizeMultiplier={1.3}>
                {text}
              </AppText>
            </Pressable>
          </ScrollView>
        </Animated.View>
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: darkMapColors.background },
  top: { height: TOP_HEIGHT, flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: spacing.lg },
  shareButton: { minHeight: BUTTON, flexDirection: "row", alignItems: "center", gap: spacing.sm, paddingHorizontal: spacing.lg },
  shareLabel: { fontFamily: playFonts.heading, fontSize: 18, lineHeight: 24, color: darkMapColors.buttonText },
  close: {
    width: BUTTON,
    height: BUTTON,
    borderRadius: BUTTON / 2,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: darkMapColors.button,
    borderBottomWidth: 3,
    borderBottomColor: darkMapColors.buttonEdge,
  },
  captionSpace: { height: CAPTION_HEIGHT, justifyContent: "center", paddingHorizontal: spacing.xl },
  caption: { alignItems: "center", gap: 2 },
  title: { fontFamily: playFonts.heading, fontSize: 28, lineHeight: 34, color: darkMapColors.text, textAlign: "center" },
  artist: { fontFamily: playFonts.bodyBold, fontSize: 18, lineHeight: 24, color: darkMapColors.spark, textAlign: "center" },
  origin: { fontFamily: playFonts.body, fontSize: 14, lineHeight: 20, color: darkMapColors.textMuted, textAlign: "center" },
  // The painting, its plinth and the button, in the middle of the room left under the caption.
  stage: { flex: 1, alignItems: "center", justifyContent: "center", paddingBottom: spacing.xl },
  frame: {
    padding: FRAME,
    paddingBottom: FRAME - FRAME_EDGE,
    borderRadius: 8,
    borderBottomWidth: FRAME_EDGE,
    backgroundColor: darkMapColors.frame,
    borderBottomColor: darkMapColors.frameShade,
  },
  canvas: { borderRadius: 2, overflow: "hidden", backgroundColor: "#2A2320" },
  slab: { height: PLINTH.slab },
  aboutSpace: { height: ABOUT_SPACE, justifyContent: "flex-end" },
  aboutButton: { minHeight: ABOUT_BUTTON, flexDirection: "row", alignItems: "center", gap: spacing.sm, paddingHorizontal: spacing.xl },
  aboutLabel: { fontFamily: playFonts.heading, fontSize: 18, lineHeight: 24, color: darkMapColors.buttonText },
  ledge: { height: PLINTH.ledge, borderRadius: 4 },
  base: { height: PLINTH.base, alignItems: "center", justifyContent: "center", borderBottomLeftRadius: 6, borderBottomRightRadius: 6 },
  aboutBackdrop: { position: "absolute", top: 0, right: 0, bottom: 0, left: 0, backgroundColor: "rgba(8, 9, 24, 0.6)" },
  aboutRoot: { flex: 1, justifyContent: "flex-end", paddingHorizontal: spacing.lg },
  aboutCard: {
    gap: spacing.sm,
    padding: spacing.xl,
    borderRadius: 20,
    borderWidth: 2,
    borderBottomWidth: 6,
    backgroundColor: darkMapColors.brick,
  },
  aboutTitle: { fontFamily: playFonts.heading, fontSize: 24, lineHeight: 30, color: darkMapColors.text },
  aboutScroll: { flexGrow: 0 },
  aboutText: { fontFamily: playFonts.body, fontSize: 17, lineHeight: 25, color: darkMapColors.text },
  level: { fontFamily: playFonts.heading, fontSize: 24, lineHeight: 30, letterSpacing: 1, color: "rgba(255, 255, 255, 0.78)" },
});
