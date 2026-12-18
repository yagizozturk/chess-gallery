import Landmark from "lucide-react-native/icons/landmark";
import Puzzle from "lucide-react-native/icons/puzzle";
import Sparkle from "lucide-react-native/icons/sparkle";
import X from "lucide-react-native/icons/x";
import { useTranslation } from "react-i18next";
import { Modal, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from "react-native";
import Animated from "react-native-reanimated";

import type { JourneySection } from "@/api/types";
import { AppText } from "@/components/app-text";
import { Button } from "@/components/button";
import { Card, MODAL_EDGE } from "@/components/card";
import { Chunky } from "@/components/chunky";
import { popupEntering } from "@/components/popup-motion";
import { ProgressBar } from "@/components/progress-bar";
import { solvedCount } from "@/features/gallery/gallery-items";
import { LockedFrame } from "@/features/gallery/locked-frame";
import { CreamFrame, FRAME, PaintingImage } from "@/features/gallery/painting-card";
import { fitPainting } from "@/features/map/layout";
import { colors, playFonts, radius, spacing } from "@/theme";

const MAX_CARD = 420;
const CLOSE = 48;
const SPARKLE = 30;
/** The painting's share of the card's width. */
const PAINTING_SHARE = 0.62;
const MAX_PAINTING_HEIGHT = 240;
/** Longer descriptions scroll. */
const MAX_DESCRIPTION_HEIGHT = 150;

type PaintingModalProps = {
  visible: boolean;
  /** Kept while the popup fades out. */
  section: JourneySection | null;
  /** 1-based position on the map ("Section 5"). */
  number: number;
  onClose: () => void;
  /** Locked painting: back to the map, to the step to play. */
  onContinue: () => void;
  onUrlExpired: () => void;
};

/** A painting of the gallery up close: its name, artist, museum and description once unlocked, its progress before. */
export function PaintingModal({ visible, section, number, onClose, onContinue, onUrlExpired }: PaintingModalProps) {
  const { t } = useTranslation();
  const { width } = useWindowDimensions();
  const cardWidth = Math.min(width - 2 * spacing.xl, MAX_CARD);
  const paintingWidth = Math.round((cardWidth - 2 * spacing.xl) * PAINTING_SHARE);

  return (
    <Modal visible={visible && section !== null} transparent animationType="fade" statusBarTranslucent onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel={t("common.close")} />
        {section ? (
          <Animated.View entering={popupEntering} style={{ width: cardWidth }}>
            <Card style={styles.card} edge={MODAL_EDGE}>
              {section.revealed ? (
                <Unlocked section={section} paintingWidth={paintingWidth} onClose={onClose} onUrlExpired={onUrlExpired} />
              ) : (
                <Locked section={section} number={number} paintingWidth={paintingWidth} onContinue={onContinue} />
              )}
              <Chunky
                color={colors.violet}
                edgeColor={colors.violetEdge}
                depth={4}
                radius={CLOSE / 2}
                onPress={onClose}
                accessibilityLabel={t("common.close")}
                hitSlop={8}
                style={styles.close}
                faceStyle={styles.closeFace}
              >
                <X size={26} strokeWidth={3.5} color={colors.text} />
              </Chunky>
            </Card>
          </Animated.View>
        ) : null}
      </View>
    </Modal>
  );
}

type UnlockedProps = { section: JourneySection; paintingWidth: number; onClose: () => void; onUrlExpired: () => void };

function Unlocked({ section, paintingWidth, onClose, onUrlExpired }: UnlockedProps) {
  const { t } = useTranslation();
  const { painting } = section;
  // The whole painting, at its own shape.
  const box = fitPainting(painting, paintingWidth - 2 * FRAME, MAX_PAINTING_HEIGHT);
  const artist = [painting.artist, painting.year].filter(Boolean).join(" · ");
  return (
    <>
      <View style={styles.paintingRow}>
        <Sparkle size={SPARKLE} color={colors.gold} fill={colors.gold} style={styles.sparkleLeft} />
        <CreamFrame>
          <PaintingImage section={section} width={box.width} height={box.height} fit="contain" onUrlExpired={onUrlExpired} />
        </CreamFrame>
        <Sparkle size={SPARKLE} color={colors.gold} fill={colors.gold} style={styles.sparkleRight} />
      </View>
      <View style={styles.text}>
        <AppText style={styles.title} accessibilityRole="header" numberOfLines={2} adjustsFontSizeToFit maxFontSizeMultiplier={1.2}>
          {painting.title ?? t("map.unknownPainting")}
        </AppText>
        {artist ? (
          <AppText style={styles.subtitle} numberOfLines={2} maxFontSizeMultiplier={1.2}>
            {artist}
          </AppText>
        ) : null}
      </View>
      {painting.museum ? (
        <View style={styles.infoRow}>
          <Landmark size={26} strokeWidth={2.4} color={colors.gold} />
          <AppText style={styles.info} numberOfLines={2} maxFontSizeMultiplier={1.2}>
            {painting.museum}
          </AppText>
        </View>
      ) : null}
      {painting.description ? (
        <ScrollView style={styles.description} showsVerticalScrollIndicator={false}>
          <AppText style={styles.descriptionText} maxFontSizeMultiplier={1.3}>
            {painting.description}
          </AppText>
        </ScrollView>
      ) : null}
      <Button title={t("gallery.back")} variant="secondary" onPress={onClose} />
    </>
  );
}

type LockedProps = { section: JourneySection; number: number; paintingWidth: number; onContinue: () => void };

function Locked({ section, number, paintingWidth, onContinue }: LockedProps) {
  const { t } = useTranslation();
  const solved = solvedCount(section);
  const total = section.chapters.length;
  return (
    <>
      <View style={styles.center}>
        <LockedFrame width={paintingWidth} />
      </View>
      <View style={styles.text}>
        <AppText style={styles.title} accessibilityRole="header" numberOfLines={1} adjustsFontSizeToFit maxFontSizeMultiplier={1.2}>
          {t("gallery.lockedTitle")}
        </AppText>
        <AppText style={styles.subtitle} maxFontSizeMultiplier={1.2}>
          {t("map.sectionN", { n: number })}
        </AppText>
      </View>
      <View style={styles.progress}>
        <View style={styles.infoRow}>
          <Puzzle size={26} strokeWidth={2} color={colors.violetEdge} fill={colors.violet} />
          <AppText style={styles.info} maxFontSizeMultiplier={1.2}>
            {t("gallery.puzzlesSolved", { count: solved, total })}
          </AppText>
        </View>
        <ProgressBar value={total > 0 ? solved / total : 0} />
        {section.status === "locked" ? (
          <AppText variant="caption" style={styles.hint}>
            {t("map.lockedMessage")}
          </AppText>
        ) : null}
      </View>
      <Button title={t("gallery.continue")} onPress={onContinue} />
    </>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: colors.backdrop },
  card: {
    alignItems: "stretch",
    gap: spacing.lg,
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.xxl,
    paddingBottom: spacing.xl,
    borderRadius: radius.xl + 8,
    borderWidth: 2,
    borderColor: colors.violetEdge,
    backgroundColor: colors.surface,
  },
  close: { position: "absolute", top: spacing.md, right: spacing.md },
  closeFace: { width: CLOSE, height: CLOSE, alignItems: "center", justifyContent: "center" },
  paintingRow: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: spacing.md },
  sparkleLeft: { marginBottom: spacing.xxl },
  sparkleRight: { marginTop: spacing.xxxl },
  text: { alignItems: "center", gap: 2 },
  title: { fontFamily: playFonts.heading, fontSize: 34, lineHeight: 40, color: colors.text, textAlign: "center" },
  subtitle: { fontFamily: playFonts.bodyBold, fontSize: 20, lineHeight: 26, color: colors.accent, textAlign: "center" },
  progress: { gap: spacing.sm, paddingHorizontal: spacing.md },
  infoRow: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: spacing.sm },
  info: { flexShrink: 1, fontFamily: playFonts.bodyBold, fontSize: 18, lineHeight: 24, color: colors.text },
  hint: { textAlign: "center" },
  description: { flexGrow: 0, maxHeight: MAX_DESCRIPTION_HEIGHT },
  descriptionText: { fontFamily: playFonts.body, fontSize: 16, lineHeight: 23, color: colors.textMuted, textAlign: "center" },
  center: { alignItems: "center" },
});
