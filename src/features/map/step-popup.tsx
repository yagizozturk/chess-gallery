import { useTranslation } from "react-i18next";
import { Pressable, StyleSheet, useWindowDimensions, View } from "react-native";
import Animated, { type SharedValue, useAnimatedStyle } from "react-native-reanimated";

import { useChapterPreview } from "@/api/puzzles";
import { AppText } from "@/components/app-text";
import { Chunky } from "@/components/chunky";
import { popupEntering } from "@/components/popup-motion";
import type { SectionTheme } from "@/features/map/section-theme";
import { POPUP_GAP, type PopupAnchor, popupBox } from "@/features/map/step-popup-place";
import { packStep } from "@/features/offline/pack-rules";
import { useOfflineState } from "@/features/offline/store";
import { useOnline } from "@/lib/network";
import { playFonts, spacing } from "@/theme";

const MAX_WIDTH = 420;
const RADIUS = 20;
/** The card's deeper bottom edge. */
const EDGE = 4;
/** The arrow: a square turned 45°, half of it out of the card. */
const ARROW = 16;
const ARROW_INSET = RADIUS + ARROW / 2;
// The card's place is worked out for its usual height, so its text may only grow so much.
const MAX_FONT_SCALE = 1.3;

/** Where a popup stands, and what its touches do. */
type PopupPlaceProps = {
  theme: SectionTheme;
  anchor: PopupAnchor;
  side: "below" | "above";
  /** The list's scroll position: the popup moves with the step. */
  scrollY: SharedValue<number>;
  /** The list's own free space above its first row. */
  inset: number;
  onStart: () => void;
  onClose: () => void;
};

type StepPopupProps = PopupPlaceProps & {
  chapterId: string;
  /** 1-based, in the section. */
  number: number;
  total: number;
  /** In place of the theme, the step's number and Start: the player's first puzzle after the lessons (specs/038). */
  words?: { title: string; line: string; start: string };
};

/** The popup of a puzzle's step: its main theme, the step's number and a Start button. */
export function StepPopup({ chapterId, number, total, words, ...place }: StepPopupProps) {
  const { t } = useTranslation();
  // Offline (specs/030-offline-play) the step's puzzle is the pack's; a step the pack does not hold waits
  // for the connection. Online with solves waiting the pack's puzzle is the one the player gets too.
  const online = useOnline();
  const { pack, queue } = useOfflineState();
  const step = packStep(pack, chapterId);
  const fromPack = step !== null && (!online || queue.length > 0);
  const unavailable = !online && step === null;
  const preview = useChapterPreview(fromPack || unavailable ? null : chapterId);

  const data = fromPack ? step.puzzle : preview.data;
  const title = data
    ? data.theme_slug
      ? t(`themes.${data.theme_slug}` as "themes.fork", { defaultValue: data.theme_title ?? data.theme_slug })
      : t("map.popup.untitled")
    : preview.isError || unavailable
      ? t("map.popup.untitled")
      : null;

  return (
    <PopupCard
      {...place}
      title={words?.title ?? title}
      line={words?.line ?? t("map.popup.step", { n: number, total })}
      start={words?.start ?? t("map.popup.start")}
      note={unavailable ? t("offline.packEnd") : null}
    />
  );
}

type PopupCardProps = PopupPlaceProps & {
  /** null while it loads. */
  title: string | null;
  line: string;
  /** What the button says. */
  start: string;
  /** In place of the button: why the step cannot be played now. */
  note?: string | null;
};

/**
 * The popup a playable step opens on the map, as on Duolingo: in the section's colour, pointing at the
 * step, with what it is about and a Start button. A tap anywhere else closes it.
 */
export function PopupCard({ title, line, start, note = null, theme, anchor, side, scrollY, inset, onStart, onClose }: PopupCardProps) {
  const { t } = useTranslation();
  const { width } = useWindowDimensions();
  const box = popupBox(anchor.x, width, spacing.lg, MAX_WIDTH, ARROW_INSET);

  const follow = useAnimatedStyle(() => ({
    transform: [{ translateY: inset + (side === "below" ? anchor.bottom : anchor.top) - scrollY.value }],
  }));

  return (
    // Modal here, not on the card: VoiceOver leaves the map behind and keeps the popup and its close area.
    <View style={StyleSheet.absoluteFill} pointerEvents="box-none" accessibilityViewIsModal onAccessibilityEscape={onClose}>
      <Pressable
        style={StyleSheet.absoluteFill}
        onPressIn={onClose}
        accessibilityRole="button"
        accessibilityLabel={t("common.close")}
      />
      <Animated.View pointerEvents="box-none" style={[styles.anchor, side === "below" ? styles.anchorBelow : styles.anchorAbove, follow]}>
        <Animated.View
          entering={popupEntering}
          style={[
            styles.card,
            side === "below" ? { top: POPUP_GAP + ARROW / 2 } : { bottom: POPUP_GAP + ARROW / 2 },
            { left: box.left, width: box.width, backgroundColor: theme.accent, borderBottomColor: theme.accentDark },
          ]}
        >
          <View
            pointerEvents="none"
            style={[
              styles.arrow,
              { left: box.arrowX - ARROW / 2 },
              side === "below"
                ? { top: -ARROW / 2, backgroundColor: theme.accent }
                : { bottom: -ARROW / 2 - EDGE, backgroundColor: theme.accentDark },
            ]}
          />
          {title ? (
            <AppText style={styles.title} numberOfLines={1} accessibilityRole="header" maxFontSizeMultiplier={MAX_FONT_SCALE}>
              {title}
            </AppText>
          ) : (
            <View style={[styles.placeholder, styles.titlePlaceholder]} />
          )}
          <AppText style={styles.line} maxFontSizeMultiplier={MAX_FONT_SCALE}>
            {line}
          </AppText>
          {note ? (
            <AppText style={styles.line} maxFontSizeMultiplier={MAX_FONT_SCALE}>
              {note}
            </AppText>
          ) : (
            <Chunky
              color="#FFFFFF"
              edgeColor={`${theme.accentDark}66`}
              depth={5}
              radius={16}
              onPress={onStart}
              accessibilityLabel={start}
              style={styles.button}
              faceStyle={styles.buttonFace}
            >
              <AppText style={[styles.buttonText, { color: theme.accentDark }]} numberOfLines={1} maxFontSizeMultiplier={MAX_FONT_SCALE}>
                {start}
              </AppText>
            </Chunky>
          )}
        </Animated.View>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  // As tall as the list and to one side of the step, so the card is inside it: VoiceOver does not find
  // what hangs out of a view without a height.
  anchor: { position: "absolute", left: 0, right: 0, height: "100%" },
  anchorBelow: { top: 0 },
  anchorAbove: { bottom: "100%" },
  card: {
    position: "absolute",
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.lg + 2,
    paddingBottom: spacing.lg,
    borderRadius: RADIUS,
    borderBottomWidth: EDGE,
  },
  arrow: { position: "absolute", width: ARROW, height: ARROW, borderRadius: 3, transform: [{ rotate: "45deg" }] },
  title: { fontFamily: playFonts.heading, fontSize: 24, lineHeight: 30, color: "#FFFFFF" },
  line: { fontFamily: playFonts.body, fontSize: 16, lineHeight: 22, color: "rgba(255, 255, 255, 0.9)" },
  placeholder: { borderRadius: 6, backgroundColor: "rgba(255, 255, 255, 0.28)" },
  titlePlaceholder: { width: "45%", height: 22, marginVertical: 4 },
  button: { marginTop: spacing.md },
  buttonFace: { minHeight: 50, alignItems: "center", justifyContent: "center", paddingHorizontal: spacing.lg },
  buttonText: { fontFamily: playFonts.heading, fontSize: 20, letterSpacing: 1, textTransform: "uppercase" },
});
