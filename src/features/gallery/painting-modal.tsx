import Puzzle from "lucide-react-native/icons/puzzle";
import X from "lucide-react-native/icons/x";
import { useTranslation } from "react-i18next";
import { Modal, Pressable, StyleSheet, useWindowDimensions, View } from "react-native";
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
import { PaintingImage } from "@/features/gallery/painting-card";
import { PaintingDetail } from "@/features/painting/painting-detail";
import { colors, playFonts, radius, spacing } from "@/theme";

const MAX_CARD = 420;
const CLOSE = 48;
/** The locked frame's share of the card's width. */
const PAINTING_SHARE = 0.62;

type PaintingModalProps = {
  visible: boolean;
  /** Kept while the popup fades out. */
  section: JourneySection | null;
  /** 1-based position on the map ("Section 5"); null: the lessons' painting, always unlocked here. */
  number: number | null;
  /** "Learn the Basics" is not over: every painting waits behind it. */
  lessonsFirst: boolean;
  onClose: () => void;
  /** Locked painting: back to the map, to the step to play. */
  onContinue: () => void;
  onUrlExpired: () => void;
};

/**
 * A painting of the gallery up close. Unlocked: full screen, its name, artist, museum and facts
 * (specs/032-painting-screens). Locked: a popup with its progress.
 */
export function PaintingModal({ visible, section, number, lessonsFirst, onClose, onContinue, onUrlExpired }: PaintingModalProps) {
  // Which popup is up is kept while it fades out (section may change under it).
  const revealed = section?.revealed ?? false;
  return (
    <>
      <Modal
        visible={visible && section !== null && revealed}
        transparent
        animationType="fade"
        statusBarTranslucent
        onRequestClose={onClose}
      >
        {section && revealed ? <Unlocked section={section} onClose={onClose} onUrlExpired={onUrlExpired} /> : null}
      </Modal>
      <LockedPopup
        visible={visible && section !== null && !revealed}
        section={section}
        number={number}
        lessonsFirst={lessonsFirst}
        onClose={onClose}
        onContinue={onContinue}
      />
    </>
  );
}

type UnlockedProps = { section: JourneySection; onClose: () => void; onUrlExpired: () => void };

/** Screen 1 of specs/032: "My Gallery", the painting in gold, its museum and facts, "Back to Gallery". */
function Unlocked({ section, onClose, onUrlExpired }: UnlockedProps) {
  const { t } = useTranslation();
  return (
    <PaintingDetail
      title={t("gallery.title")}
      painting={section.painting}
      showMuseum
      renderPainting={(size) => <PaintingImage section={section} width={size.width} height={size.height} fit="contain" onUrlExpired={onUrlExpired} />}
      buttonTitle={t("gallery.back")}
      onClose={onClose}
    />
  );
}

type LockedPopupProps = {
  visible: boolean;
  section: JourneySection | null;
  number: number | null;
  lessonsFirst: boolean;
  onClose: () => void;
  onContinue: () => void;
};

/** A locked painting: its progress in a popup, and the way back to the map. */
function LockedPopup({ visible, section, number, lessonsFirst, onClose, onContinue }: LockedPopupProps) {
  const { t } = useTranslation();
  const { width } = useWindowDimensions();
  const cardWidth = Math.min(width - 2 * spacing.xl, MAX_CARD);
  const paintingWidth = Math.round((cardWidth - 2 * spacing.xl) * PAINTING_SHARE);

  return (
    <Modal visible={visible} transparent animationType="fade" statusBarTranslucent onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel={t("common.close")} />
        {section ? (
          <Animated.View entering={popupEntering} style={{ width: cardWidth }}>
            <Card style={styles.card} edge={MODAL_EDGE}>
              <Locked section={section} number={number} lessonsFirst={lessonsFirst} paintingWidth={paintingWidth} onContinue={onContinue} />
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

type LockedProps = { section: JourneySection; number: number | null; lessonsFirst: boolean; paintingWidth: number; onContinue: () => void };

function Locked({ section, number, lessonsFirst, paintingWidth, onContinue }: LockedProps) {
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
        {number === null ? null : (
          <AppText style={styles.subtitle} maxFontSizeMultiplier={1.2}>
            {t("map.sectionN", { n: number })}
          </AppText>
        )}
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
            {t(lessonsFirst ? "basics.locked" : "map.lockedMessage")}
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
  text: { alignItems: "center", gap: 2 },
  title: { fontFamily: playFonts.heading, fontSize: 34, lineHeight: 40, color: colors.text, textAlign: "center" },
  subtitle: { fontFamily: playFonts.bodyBold, fontSize: 20, lineHeight: 26, color: colors.accent, textAlign: "center" },
  progress: { gap: spacing.sm, paddingHorizontal: spacing.md },
  infoRow: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: spacing.sm },
  info: { flexShrink: 1, fontFamily: playFonts.bodyBold, fontSize: 18, lineHeight: 24, color: colors.text },
  hint: { textAlign: "center" },
  center: { alignItems: "center" },
});
