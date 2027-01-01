import { Image } from "expo-image";
import { type ComponentRef, forwardRef, useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import { StyleSheet, Text, View } from "react-native";

import type { JourneySection } from "@/api/types";
import { ClothCover } from "@/features/map/art";
import { imageSource } from "@/features/map/image-source";
import { fitPainting } from "@/features/map/layout";
import { StillBackdrop } from "@/features/map/map-backdrop";
import type { SectionTheme } from "@/features/map/section-theme";
import type { ShareKind } from "@/features/share/share-text";
import { darkMapColors, playFonts } from "@/theme";

/** Laid out in points at this size, captured at 1080 × 1920 (use-share-painting.tsx). */
export const CARD = { width: 360, height: 640 } as const;
const FRAME = 12;
const PAINTING_MAX = { width: CARD.width - 2 * 32 - 2 * FRAME, height: 250 };
/** Captured anyway if an image has not loaded by then (a missing tile stays dark). */
const LOAD_TIMEOUT_MS = 4000;

/** The card's view, for captureRef. */
export type ShareCardHandle = ComponentRef<typeof View>;

export type ShareCardProps = {
  kind: ShareKind;
  section: JourneySection;
  /** The section's place on the map, from 1; null for "Learn the Basics". */
  number: number | null;
  theme: SectionTheme;
  /** Tiles open when the painting was won. */
  tilesOpen: number;
  storeUrl: string | null;
  /** Every image is in (or the wait is over): the card can be captured. Called once. */
  onReady: () => void;
};

/**
 * The share card (specs/029-growth-basics, FR-013): the wall, the app's name, the section, the painting
 * in its frame, its name only if the player named it, what they did and the store link.
 * A named painting shows its tiles as they were (closed ones under cloth); a finished one, whole.
 */
export const ShareCard = forwardRef<ShareCardHandle, ShareCardProps>(function ShareCard(
  { kind, section, number, theme, tilesOpen, storeUrl, onReady },
  ref,
) {
  const { t } = useTranslation();
  const { painting } = section;
  const box = fitPainting(painting, PAINTING_MAX.width, PAINTING_MAX.height);
  const whole = kind === "complete" && !!painting.full_image_url;
  const tiles = section.tiles.filter((tile) => tile.url);
  const expected = whole ? 1 : tiles.length;
  // Not a spoiler: the name only once the player has named it (FR-014).
  const title = section.guessed_correctly ? (painting.title ?? null) : null;

  const done = useRef(false);
  const loaded = useRef(0);
  const finish = useRef(onReady);
  useEffect(() => {
    finish.current = onReady;
  });
  const ready = () => {
    if (done.current) return;
    done.current = true;
    finish.current();
  };
  const onImage = () => {
    loaded.current += 1;
    if (loaded.current >= expected) ready();
  };

  useEffect(() => {
    if (expected === 0) ready();
    const timer = setTimeout(ready, LOAD_TIMEOUT_MS);
    return () => clearTimeout(timer);
    // Once per card.
  }, []);

  return (
    <View ref={ref} collapsable={false} style={styles.card}>
      <StillBackdrop width={CARD.width} />

      <View style={styles.top}>
        <Text allowFontScaling={false} style={styles.brand}>
          CHESS GALLERY
        </Text>
        <View style={[styles.sectionPill, { backgroundColor: theme.accentDark }]}>
          <Text allowFontScaling={false} style={styles.sectionText}>
            {(number === null ? t("basics.title") : t("map.sectionN", { n: number })).toLocaleUpperCase()}
          </Text>
        </View>
      </View>

      <View style={styles.middle}>
        <View style={styles.frame}>
          <View style={[styles.canvas, { width: box.width, height: box.height }]}>
            {whole ? (
              <Image
                source={imageSource(painting.full_image_url!)}
                style={StyleSheet.absoluteFill}
                contentFit="fill"
                onLoad={onImage}
                onError={onImage}
              />
            ) : (
              <Tiles section={section} width={box.width} height={box.height} onImage={onImage} />
            )}
          </View>
        </View>

        {title ? (
          <View style={styles.caption}>
            <Text allowFontScaling={false} style={styles.title} numberOfLines={2}>
              {title}
            </Text>
            {painting.artist ? (
              <Text allowFontScaling={false} style={styles.artist} numberOfLines={1}>
                {painting.artist}
              </Text>
            ) : null}
          </View>
        ) : null}

        <Text allowFontScaling={false} style={styles.headline}>
          {number === null
            ? t("share.cardBasics")
            : kind === "guess"
              ? t("share.cardGuess", { open: tilesOpen, total: section.total_tiles })
              : t("share.cardComplete", { count: section.chapters.length })}
        </Text>
      </View>

      <View style={styles.bottom}>
        {storeUrl ? (
          <View style={styles.store}>
            <Text allowFontScaling={false} style={styles.storeLabel}>
              {t("share.store")}
            </Text>
            <Text allowFontScaling={false} style={styles.storeUrl} numberOfLines={1}>
              {storeUrl.replace(/^https?:\/\//, "")}
            </Text>
          </View>
        ) : null}
      </View>
    </View>
  );
});

/** The painting cut in its tiles, as in the game: open ones show, closed ones under their cloth. */
function Tiles({ section, width, height, onImage }: { section: JourneySection; width: number; height: number; onImage: () => void }) {
  const { grid_rows: rows, grid_cols: cols } = section;
  const urls = new Map(section.tiles.map((tile) => [tile.tile_index, tile.url]));
  const cells = [];
  for (let index = 0; index < rows * cols; index++) {
    const r = Math.floor(index / cols);
    const c = index % cols;
    const left = Math.round((c * width) / cols);
    const top = Math.round((r * height) / rows);
    const cellWidth = Math.round(((c + 1) * width) / cols) - left;
    const cellHeight = Math.round(((r + 1) * height) / rows) - top;
    const url = urls.get(index);
    cells.push(
      <View key={index} style={[styles.cell, { left, top, width: cellWidth, height: cellHeight }]}>
        {url ? (
          <Image
            source={imageSource(url)}
            style={StyleSheet.absoluteFill}
            contentFit="fill"
            onLoad={onImage}
            onError={onImage}
          />
        ) : (
          <ClothCover width={cellWidth} height={cellHeight} seed={index} />
        )}
      </View>,
    );
  }
  return <>{cells}</>;
}

const styles = StyleSheet.create({
  card: {
    width: CARD.width,
    height: CARD.height,
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 32,
    paddingTop: 40,
    paddingBottom: 32,
    backgroundColor: darkMapColors.background,
  },
  top: { alignItems: "center", gap: 10 },
  brand: { fontFamily: playFonts.heading, fontSize: 32, lineHeight: 38, letterSpacing: 1, color: darkMapColors.spark },
  sectionPill: { paddingHorizontal: 14, paddingVertical: 4, borderRadius: 999 },
  sectionText: { fontFamily: playFonts.heading, fontSize: 15, lineHeight: 20, letterSpacing: 1.5, color: "#FFFFFF" },
  middle: { alignItems: "center", gap: 14 },
  frame: {
    padding: FRAME,
    paddingBottom: FRAME - 4,
    borderRadius: 8,
    borderBottomWidth: 4,
    backgroundColor: darkMapColors.frame,
    borderBottomColor: darkMapColors.frameShade,
  },
  canvas: { borderRadius: 2, overflow: "hidden", backgroundColor: "#2A2320" },
  cell: { position: "absolute", overflow: "hidden" },
  caption: { alignItems: "center", gap: 2 },
  title: { fontFamily: playFonts.heading, fontSize: 24, lineHeight: 29, color: darkMapColors.text, textAlign: "center" },
  artist: { fontFamily: playFonts.bodyBold, fontSize: 16, lineHeight: 21, color: darkMapColors.spark, textAlign: "center" },
  headline: { fontFamily: playFonts.heading, fontSize: 24, lineHeight: 30, color: darkMapColors.text, textAlign: "center" },
  bottom: { alignItems: "center", gap: 12 },
  store: { alignItems: "center" },
  storeLabel: { fontFamily: playFonts.bodyBold, fontSize: 14, lineHeight: 18, color: darkMapColors.textMuted },
  storeUrl: { fontFamily: playFonts.bodyBold, fontSize: 14, lineHeight: 18, color: darkMapColors.text },
});
