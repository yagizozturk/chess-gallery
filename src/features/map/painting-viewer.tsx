import X from "lucide-react-native/icons/x";
import { useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Modal, Pressable, StyleSheet, useWindowDimensions, View } from "react-native";
import Animated, { FadeIn } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import type { JourneySection } from "@/api/types";
import { AppText } from "@/components/app-text";
import { fitPainting } from "@/features/map/layout";
import { StillBackdrop } from "@/features/map/map-backdrop";
import type { SectionTheme } from "@/features/map/section-theme";
import { TileMosaic } from "@/features/map/tile-mosaic";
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
/** The last tile's cloth reports when it is off; should its image be missing, stop waiting after this. */
const LIFT_LIMIT_MS = 2500;

/** What lifts once the viewer is open: every cover left (a correct guess), or the last tile's. */
export type Unveiling = "all" | { tileIndex: number };

type PaintingViewerProps = {
  section: JourneySection | undefined;
  /** 1-based position on the map: the level on the plinth. */
  number: number;
  theme: SectionTheme;
  visible: boolean;
  /** The painting has just been won: it opens as it was and is uncovered here. */
  unveiling: Unveiling | null;
  onClose: () => void;
  onUrlExpired: () => void;
};

/**
 * The painting as large as the screen allows, as far as the player has opened it, standing on a plinth
 * in its section's colour. A tap closes it.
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
function ViewerContent({ section, number, theme, unveiling, onClose, onUrlExpired }: ViewerContentProps) {
  const { t } = useTranslation();
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [covered, setCovered] = useState(unveiling !== null);
  const uncover = useCallback(() => setCovered(false), []);

  useEffect(() => {
    if (!unveiling) return;
    const timeout = setTimeout(uncover, unveiling === "all" ? UNVEIL_DELAY_MS : LIFT_LIMIT_MS);
    return () => clearTimeout(timeout);
  }, [unveiling, uncover]);

  const { painting } = section;
  const revealed = section.revealed && !covered;
  const box = fitPainting(
    painting,
    width - (FRAME + spacing.xl) * 2,
    height - insets.top - insets.bottom - TOP_HEIGHT - CAPTION_HEIGHT - PLINTH_HEIGHT - FRAME * 2 - FRAME_EDGE - spacing.xl,
  );
  const framed = box.width + 2 * FRAME;
  const origin = [painting.year, painting.museum].filter(Boolean).join(" · ");

  return (
    <Pressable style={[styles.root, { paddingTop: insets.top, paddingBottom: insets.bottom }]} onPress={onClose} accessibilityLabel={t("common.close")}>
      <StillBackdrop />
      <View style={styles.top}>
        <View style={styles.close}>
          <X size={24} strokeWidth={3} color={darkMapColors.buttonIcon} />
        </View>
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
        <View style={styles.frame}>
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
              liftTileIndex={covered && unveiling && unveiling !== "all" ? unveiling.tileIndex : null}
              onLiftDone={uncover}
            />
          </View>
        </View>
        <View style={[styles.slab, { width: framed * 0.5, backgroundColor: theme.accentDark }]} />
        <View style={[styles.ledge, { width: Math.min(width - spacing.lg * 2, framed * 0.8), backgroundColor: theme.accent }]} />
        <View style={[styles.base, { width: Math.min(width - spacing.xl * 2, framed * 0.72), backgroundColor: theme.accentDark }]}>
          <AppText style={styles.level} maxFontSizeMultiplier={1.2}>
            {t("map.level", { n: number })}
          </AppText>
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: darkMapColors.background },
  top: { height: TOP_HEIGHT, justifyContent: "center", paddingHorizontal: spacing.lg },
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
  stage: { flex: 1, alignItems: "center", justifyContent: "flex-end", paddingBottom: spacing.xl },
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
  ledge: { height: PLINTH.ledge, borderRadius: 4 },
  base: { height: PLINTH.base, alignItems: "center", justifyContent: "center", borderBottomLeftRadius: 6, borderBottomRightRadius: 6 },
  level: { fontFamily: playFonts.heading, fontSize: 24, lineHeight: 30, letterSpacing: 1, color: "rgba(255, 255, 255, 0.78)" },
});
