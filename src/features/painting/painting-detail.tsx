import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { ScrollView, StyleSheet, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import type { PaintingInfo } from "@/api/types";
import { AppText } from "@/components/app-text";
import { Button } from "@/components/button";
import { TopGlow, VioletHalo } from "@/features/painting/art";
import { artistLine, cardContent } from "@/features/painting/facts";
import { paintingBox } from "@/features/painting/layout";
import { CloseButton, FactCard, GoldFrame, MAX_FONT_SCALE, MuseumLine, TOP_BUTTON } from "@/features/painting/parts";
import { colors, playFonts, spacing } from "@/theme";

/** The painting's share of the screen's height: the rest is for its name and the card. */
const PAINTING_SHARE = 0.34;
const MAX_CONTENT_WIDTH = 520;
/** The violet glow reaches this far past the frame. */
const HALO_SPREAD = 70;

type Size = { width: number; height: number };

type PaintingDetailProps = {
  /** In the middle of the top bar ("My Gallery", "Behind the painting"). */
  title: string;
  painting: Pick<PaintingInfo, "width" | "height" | "title" | "artist" | "year" | "museum" | "description" | "facts">;
  /** The painting itself, at the size given (inside the gold frame). */
  renderPainting: (size: Size) => ReactNode;
  /** Under the name: the museum and its city (the gallery shows it; "Behind the painting" leaves it to the screen under it). */
  showMuseum?: boolean;
  /** The button pinned to the bottom ("Back to Gallery", "Back to painting"). */
  buttonTitle: string;
  /** The close button and the bottom button both go back. */
  onClose: () => void;
};

/**
 * A revealed painting up close, full screen (specs/032): the gallery's painting and "Behind the painting".
 * The painting at its own shape in a gold frame on a violet glow, its name, "Artist · year", the museum,
 * then the fact card. The page scrolls on a small screen; the button stays at the bottom.
 */
export function PaintingDetail({ title, painting, renderPainting, showMuseum = false, buttonTitle, onClose }: PaintingDetailProps) {
  const { t } = useTranslation();
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const contentWidth = Math.min(width, MAX_CONTENT_WIDTH) - 2 * spacing.xl;
  const box = paintingBox(painting, { width: contentWidth - 2 * spacing.xl, height: height * PAINTING_SHARE });
  const halo = Math.max(box.width, box.height) + 2 * HALO_SPREAD;
  const byline = artistLine(painting.artist, painting.year, t);

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      <View pointerEvents="none" style={styles.glow}>
        <TopGlow width={width} height={height * 0.45} />
      </View>
      <View style={styles.top}>
        <CloseButton onPress={onClose} />
        <AppText style={styles.title} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} maxFontSizeMultiplier={1.2} accessibilityRole="header">
          {title}
        </AppText>
        {/* Balances the close button, so the title stays in the middle. */}
        <View style={styles.side} />
      </View>
      <ScrollView style={styles.scroll} contentContainerStyle={[styles.content, { width: contentWidth + 2 * spacing.xl }]} showsVerticalScrollIndicator={false}>
        <View style={styles.stage}>
          <View pointerEvents="none" style={[styles.halo, { width: halo, height: halo, marginLeft: -halo / 2, marginTop: -halo / 2 }]}>
            <VioletHalo size={halo} />
          </View>
          <GoldFrame>{renderPainting(box)}</GoldFrame>
        </View>
        <View style={styles.names}>
          <AppText style={styles.name} maxFontSizeMultiplier={MAX_FONT_SCALE}>
            {painting.title ?? t("map.unknownPainting")}
          </AppText>
          {byline ? (
            <AppText style={styles.byline} maxFontSizeMultiplier={MAX_FONT_SCALE}>
              {byline}
            </AppText>
          ) : null}
        </View>
        {showMuseum && painting.museum ? <MuseumLine museum={painting.museum} /> : null}
        <FactCard content={cardContent(painting)} />
      </ScrollView>
      <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, spacing.lg) }]}>
        <Button title={buttonTitle} variant="secondary" onPress={onClose} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  glow: { position: "absolute", top: 0, left: 0, right: 0 },
  top: { height: TOP_BUTTON + spacing.xl, flexDirection: "row", alignItems: "center", gap: spacing.sm, paddingHorizontal: spacing.lg },
  side: { width: TOP_BUTTON },
  title: { flex: 1, fontFamily: playFonts.heading, fontSize: 28, lineHeight: 34, color: colors.text, textAlign: "center" },
  scroll: { flex: 1 },
  content: { alignSelf: "center", alignItems: "center", gap: spacing.md, paddingHorizontal: spacing.xl, paddingTop: spacing.xl, paddingBottom: spacing.xl },
  stage: { alignItems: "center", justifyContent: "center", marginBottom: spacing.sm },
  halo: { position: "absolute", left: "50%", top: "50%" },
  names: { alignItems: "center", gap: 2 },
  name: { fontFamily: playFonts.heading, fontSize: 30, lineHeight: 36, color: colors.text, textAlign: "center" },
  byline: { fontFamily: playFonts.bodyBold, fontSize: 19, lineHeight: 25, color: colors.yellow, textAlign: "center" },
  footer: { paddingHorizontal: spacing.xl, paddingTop: spacing.md, backgroundColor: colors.background },
});
