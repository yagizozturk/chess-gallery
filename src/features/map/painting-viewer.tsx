import { SymbolView } from "expo-symbols";
import { useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Modal, Pressable, StyleSheet, useWindowDimensions, View } from "react-native";
import Animated, { FadeIn } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import type { JourneySection } from "@/api/types";
import { AppText } from "@/components/app-text";
import { PaintingFrame } from "@/features/map/art";
import { fitPainting } from "@/features/map/layout";
import { TileMosaic } from "@/features/map/tile-mosaic";
import { colors, fonts, spacing } from "@/theme";

const FRAME = 14;
/** Below the painting: name, artist and museum. */
const CAPTION_HEIGHT = 130;
const CLOSE_HEIGHT = 56;
/** The covered painting is seen for a moment before its covers lift. */
const UNVEIL_DELAY_MS = 600;
/** The last tile's cloth reports when it is off; should its image be missing, stop waiting after this. */
const LIFT_LIMIT_MS = 2500;

/** What lifts once the viewer is open: every cover left (a correct guess), or the last tile's. */
export type Unveiling = "all" | { tileIndex: number };

type PaintingViewerProps = {
  section: JourneySection | undefined;
  visible: boolean;
  /** The painting has just been won: it opens as it was and is uncovered here. */
  unveiling: Unveiling | null;
  onClose: () => void;
  onUrlExpired: () => void;
};

/** The painting as large as the screen allows, as far as the player has opened it. A tap closes it. */
export function PaintingViewer({ section, visible, unveiling, onClose, onUrlExpired }: PaintingViewerProps) {
  if (!section) return null;
  return (
    <Modal visible={visible} transparent animationType="fade" statusBarTranslucent onRequestClose={onClose}>
      <ViewerContent section={section} unveiling={unveiling} onClose={onClose} onUrlExpired={onUrlExpired} />
    </Modal>
  );
}

type ViewerContentProps = Omit<PaintingViewerProps, "section" | "visible"> & { section: JourneySection };

/** Mounted each time the modal opens, so every unveiling starts covered. */
function ViewerContent({ section, unveiling, onClose, onUrlExpired }: ViewerContentProps) {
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
    width - (FRAME + spacing.md) * 2,
    height - insets.top - insets.bottom - CLOSE_HEIGHT - CAPTION_HEIGHT - FRAME * 2,
  );
  const origin = [painting.year, painting.museum].filter(Boolean).join(" · ");

  return (
    <Pressable
      style={[styles.root, { paddingTop: insets.top, paddingBottom: insets.bottom }]}
      onPress={onClose}
      accessibilityLabel={t("common.close")}
    >
      <View style={styles.close}>
        <SymbolView name={{ ios: "xmark", android: "close" }} size={22} tintColor="#FFFFFF" />
      </View>
      <View style={styles.center}>
        <PaintingFrame variant={revealed ? "completed" : "active"} thickness={FRAME}>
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
        </PaintingFrame>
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
              <AppText variant="caption" style={styles.origin} numberOfLines={1} maxFontSizeMultiplier={1.2}>
                {origin}
              </AppText>
            ) : null}
          </Animated.View>
        )}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: "rgba(16, 14, 12, 0.96)" },
  close: { height: CLOSE_HEIGHT, justifyContent: "center", alignItems: "flex-end", paddingHorizontal: spacing.xl },
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  captionSpace: { height: CAPTION_HEIGHT, justifyContent: "center", paddingHorizontal: spacing.xl },
  caption: { alignItems: "center" },
  title: { fontFamily: fonts.displayBold, fontSize: 26, lineHeight: 30, color: "#FFFFFF", textAlign: "center" },
  artist: { fontFamily: fonts.displayItalic, fontSize: 19, lineHeight: 25, color: colors.goldLight, textAlign: "center" },
  origin: { color: "#CFC8BC", textAlign: "center" },
});
