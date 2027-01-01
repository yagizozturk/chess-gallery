import { useAudioPlayer } from "expo-audio";
import * as Haptics from "expo-haptics";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, StyleSheet, useWindowDimensions, View } from "react-native";
import Animated, { Easing, FadeIn, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from "react-native-reanimated";

import type { JourneySection } from "@/api/types";
import { AppText } from "@/components/app-text";
import { Confetti } from "@/components/confetti";
import { HeadingGlyphs } from "@/components/heading-glyphs";
import { FramedMosaic, mosaicSize } from "@/features/basics/framed-mosaic";
import { type Lesson, LESSON_PIECES, LESSONS, LESSONS_PER_PIECE } from "@/features/basics/lessons";
import { PuzzleButton } from "@/features/puzzle/puzzle-ui";
import { useSoundEnabled } from "@/features/settings/sound-setting";
import { basicsColors, colors, playFonts, spacing } from "@/theme";

// The end of a lesson (specs/038-learn-the-basics): the small painting under the board comes up large, the
// lesson's tile loses its cloth, and Next brings the next lesson. No result screen, no brushes. The last
// lesson of a piece says so, with confetti. Next works from the first moment: nobody has to wait.

const REWARD = require("../../../assets/audio/combo_x3.wav");
const VICTORY = require("../../../assets/audio/bolum_zaferi.wav");

const GROW_MS = 420;
/** The cloth holds until the painting is in its place, then lifts. */
const HOLD_MS = GROW_MS + 220;
const LIFT_MS = 700;
const FRAME = 8;
const MAX_WIDTH = 460;
/** Where the painting comes from: the small one's size, and how far below (a share of the stage). */
const FROM_SCALE = 0.42;
const FROM_BELOW = 0.62;
// The heading has one line, so its text may only grow so much.
const MAX_FONT_SCALE = 1.2;
const PRAISE = ["one", "two", "three"] as const;

type TileOpeningProps = {
  lesson: Lesson;
  index: number;
  /** The first time it is done: its tile opens. Else the painting simply shows. */
  first: boolean;
  /** The painting with the lesson's tile. */
  section: JourneySection;
  onNext: () => void;
};

export function TileOpening({ lesson, index, first, section, onNext }: TileOpeningProps) {
  const { t } = useTranslation();
  const { width } = useWindowDimensions();
  const still = useReducedMotion();
  const soundOn = useSoundEnabled();
  const reward = useAudioPlayer(REWARD);
  const victory = useAudioPlayer(VICTORY);

  const [room, setRoom] = useState(0);
  const size = mosaicSize(section, Math.min(width - 2 * spacing.xl, MAX_WIDTH), room, FRAME);
  const ready = room > 0;

  const last = index === LESSONS.length - 1;
  const pieceDone = first && index % LESSONS_PER_PIECE === LESSONS_PER_PIECE - 1;
  const heading = pieceDone
    ? t("basics.opened.learned", { piece: t(`basics.pieces.${lesson.piece}`) })
    : !first
      ? t("basics.opened.again")
      : index === 0
        ? t("basics.opened.first")
        : t(`basics.opened.praise.${PRAISE[index % PRAISE.length]!}`);

  const grow = useSharedValue(still ? 1 : 0);
  const sounded = useRef(false);
  useEffect(() => {
    if (!ready) return;
    if (!still) grow.set(withTiming(1, { duration: GROW_MS, easing: Easing.out(Easing.cubic) }));
    if (!first || sounded.current) return;
    const timer = setTimeout(
      () => {
        sounded.current = true;
        void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
        if (!soundOn) return;
        // The last lesson keeps the victory for the painting itself (the map's viewer).
        const player = pieceDone && !last ? victory : reward;
        try {
          player
            .seekTo(0)
            .then(() => player.play())
            .catch(() => undefined);
        } catch {
          // A missed sound is fine, a crash is not.
        }
      },
      still ? 0 : HOLD_MS,
    );
    return () => clearTimeout(timer);
    // Once, as soon as the stage is laid out.
  }, [ready]);

  const paintingStyle = useAnimatedStyle(() => {
    const from = 1 - grow.get();
    return { transform: [{ translateY: from * room * FROM_BELOW }, { scale: 1 - (1 - FROM_SCALE) * from }] };
  });

  const tiles = t("map.tilesOpen", { open: section.tiles_open, total: section.total_tiles });
  return (
    <Animated.View entering={FadeIn.duration(180)} style={styles.screen} accessibilityViewIsModal>
      {/* Nothing under it is touched. */}
      <Pressable style={StyleSheet.absoluteFill} accessible={false} />
      <View style={styles.words} accessible accessibilityRole="header" accessibilityLiveRegion="polite">
        <AppText style={styles.heading} numberOfLines={1} adjustsFontSizeToFit maxFontSizeMultiplier={MAX_FONT_SCALE}>
          <HeadingGlyphs>{heading}</HeadingGlyphs>
        </AppText>
        {pieceDone ? (
          <AppText style={styles.pieces} maxFontSizeMultiplier={MAX_FONT_SCALE}>
            {t("basics.opened.pieces", { n: LESSON_PIECES.indexOf(lesson.piece) + 1, total: LESSON_PIECES.length })}
          </AppText>
        ) : null}
      </View>

      <View style={styles.stage} onLayout={({ nativeEvent }) => setRoom(Math.round(nativeEvent.layout.height))}>
        {ready ? (
          <Animated.View style={paintingStyle}>
            <FramedMosaic
              section={section}
              {...size}
              frame={FRAME}
              accessibilityLabel={tiles}
              // Reduce Motion: the tile is simply open.
              liftTile={first && !still ? lesson.tile : null}
              liftHoldMs={HOLD_MS}
              liftMs={LIFT_MS}
            />
          </Animated.View>
        ) : null}
      </View>

      <View style={styles.below}>
        {first && index === 0 ? (
          <AppText style={styles.message} maxFontSizeMultiplier={MAX_FONT_SCALE}>
            {t("basics.opened.firstMessage")}
          </AppText>
        ) : null}
        <AppText style={styles.tiles} maxFontSizeMultiplier={MAX_FONT_SCALE} accessibilityLabel={tiles}>
          {t("basics.opened.tiles", { open: section.tiles_open, total: section.total_tiles })}
        </AppText>
      </View>
      <PuzzleButton title={t(last && first ? "basics.opened.finish" : "basics.opened.next")} onPress={onNext} />
      {pieceDone && !last && ready ? <Confetti x={width / 2} y={room / 2 + 80} delay={HOLD_MS} /> : null}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  screen: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    zIndex: 10,
    gap: spacing.md,
    paddingHorizontal: spacing.xl,
    paddingBottom: spacing.lg,
    backgroundColor: colors.background,
  },
  words: { minHeight: 76, justifyContent: "center", alignItems: "center", gap: 2 },
  heading: { fontFamily: playFonts.heading, fontSize: 34, lineHeight: 42, color: colors.text, textAlign: "center" },
  pieces: { fontFamily: playFonts.heading, fontSize: 26, lineHeight: 32, color: basicsColors.section.accent, textAlign: "center", fontVariant: ["tabular-nums"] },
  stage: { flex: 1, alignItems: "center", justifyContent: "center" },
  below: { minHeight: 84, justifyContent: "center", alignItems: "center", gap: spacing.sm },
  message: { fontFamily: playFonts.bodyBold, fontSize: 20, lineHeight: 26, color: colors.text, textAlign: "center" },
  tiles: { fontFamily: playFonts.bodyBold, fontSize: 18, lineHeight: 24, color: colors.accent, textAlign: "center", fontVariant: ["tabular-nums"] },
});
