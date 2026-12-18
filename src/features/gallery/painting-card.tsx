import { Image } from "expo-image";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, StyleSheet, View } from "react-native";

import { imageCacheKey } from "@/api/signed-urls";
import type { JourneySection } from "@/api/types";
import { AppText } from "@/components/app-text";
import { FRAMED_ASPECT, LockedFrame } from "@/features/gallery/locked-frame";
import { withButtonSound } from "@/features/sound/button-sound";
import { darkMapColors, playFonts, spacing } from "@/theme";

/** The cream frame around a painting: its width on each side, and its darker bottom edge. */
export const FRAME = 8;
const FRAME_EDGE = 5;
/** The frame's thickness from the painting's top to the bottom of its edge. */
const FRAME_HEIGHT = FRAME + FRAME - 2 + FRAME_EDGE;

type PaintingImageProps = {
  section: JourneySection;
  width: number;
  height: number;
  /** cover: crop to fill the window (the wall); contain: the whole painting (the popup). */
  fit?: "cover" | "contain";
  onUrlExpired: () => void;
};

/** An unlocked painting's full image. */
export function PaintingImage({ section, width, height, fit = "cover", onUrlExpired }: PaintingImageProps) {
  const url = section.painting.full_image_url;
  return (
    <View style={[styles.canvas, { width, height }]}>
      {url ? (
        <Image
          source={{ uri: url, cacheKey: imageCacheKey(url) }}
          style={StyleSheet.absoluteFill}
          contentFit={fit}
          transition={200}
          onError={onUrlExpired}
          accessible={false}
        />
      ) : null}
    </View>
  );
}

/** A cream frame with a darker bottom edge, like the final painting on the map. */
export function CreamFrame({ children }: { children: ReactNode }) {
  return <View style={styles.frame}>{children}</View>;
}

type PaintingCardProps = { section: JourneySection; width: number; onPress: () => void; onUrlExpired: () => void };

/** A painting on the gallery wall: framed, its name (or "Locked") under it. */
export function PaintingCard({ section, width, onPress, onUrlExpired }: PaintingCardProps) {
  const { t } = useTranslation();
  const inner = width - 2 * FRAME;
  const name = section.revealed ? (section.painting.title ?? t("map.unknownPainting")) : t("gallery.locked");
  return (
    <Pressable
      onPress={withButtonSound(onPress)}
      accessibilityRole="button"
      accessibilityLabel={name}
      style={({ pressed }) => [styles.card, { width }, pressed && styles.pressed]}
    >
      {section.revealed ? (
        // The same outer size as a locked painting, so the rows line up.
        <CreamFrame>
          <PaintingImage section={section} width={inner} height={Math.round(width / FRAMED_ASPECT - FRAME_HEIGHT)} onUrlExpired={onUrlExpired} />
        </CreamFrame>
      ) : (
        <LockedFrame width={width} />
      )}
      <AppText style={styles.name} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75} maxFontSizeMultiplier={1.2}>
        {name}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { alignItems: "center", gap: spacing.sm },
  pressed: { opacity: 0.8, transform: [{ scale: 0.97 }] },
  frame: {
    padding: FRAME,
    paddingBottom: FRAME - 2,
    borderRadius: 16,
    borderBottomWidth: FRAME_EDGE,
    backgroundColor: darkMapColors.frame,
    borderBottomColor: darkMapColors.frameShade,
  },
  canvas: { borderRadius: 8, overflow: "hidden", backgroundColor: "#2A2320" },
  name: { alignSelf: "stretch", fontFamily: playFonts.bodyBold, fontSize: 18, lineHeight: 24, color: darkMapColors.text, textAlign: "center" },
});
