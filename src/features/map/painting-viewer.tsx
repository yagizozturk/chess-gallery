import { SymbolView } from "expo-symbols";
import { useTranslation } from "react-i18next";
import { Modal, Pressable, StyleSheet, useWindowDimensions, View } from "react-native";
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

type PaintingViewerProps = {
  section: JourneySection | undefined;
  visible: boolean;
  onClose: () => void;
  onUrlExpired: () => void;
};

/** The painting as large as the screen allows, as far as the player has opened it. A tap closes it. */
export function PaintingViewer({ section, visible, onClose, onUrlExpired }: PaintingViewerProps) {
  const { t } = useTranslation();
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();

  if (!section) return null;
  const { painting } = section;
  const box = fitPainting(
    painting,
    width - (FRAME + spacing.md) * 2,
    height - insets.top - insets.bottom - CLOSE_HEIGHT - CAPTION_HEIGHT - FRAME * 2,
  );
  const origin = [painting.year, painting.museum].filter(Boolean).join(" · ");

  return (
    <Modal visible={visible} transparent animationType="fade" statusBarTranslucent onRequestClose={onClose}>
      <Pressable
        style={[styles.root, { paddingTop: insets.top, paddingBottom: insets.bottom }]}
        onPress={onClose}
        accessibilityLabel={t("common.close")}
      >
        <View style={styles.close}>
          <SymbolView name={{ ios: "xmark", android: "close" }} size={22} tintColor="#FFFFFF" />
        </View>
        <View style={styles.center}>
          <PaintingFrame variant={section.revealed ? "completed" : "active"} thickness={FRAME}>
            <TileMosaic
              rows={section.grid_rows}
              cols={section.grid_cols}
              width={box.width}
              height={box.height}
              tiles={section.tiles}
              fullImageUrl={painting.full_image_url}
              revealed={section.revealed}
              onUrlExpired={onUrlExpired}
            />
          </PaintingFrame>
        </View>
        <View style={styles.caption}>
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
        </View>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: "rgba(16, 14, 12, 0.96)" },
  close: { height: CLOSE_HEIGHT, justifyContent: "center", alignItems: "flex-end", paddingHorizontal: spacing.xl },
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  caption: { height: CAPTION_HEIGHT, alignItems: "center", justifyContent: "center", paddingHorizontal: spacing.xl },
  title: { fontFamily: fonts.displayBold, fontSize: 26, lineHeight: 30, color: "#FFFFFF", textAlign: "center" },
  artist: { fontFamily: fonts.displayItalic, fontSize: 19, lineHeight: 25, color: colors.goldLight, textAlign: "center" },
  origin: { color: "#CFC8BC", textAlign: "center" },
});
