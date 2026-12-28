import { useAudioPlayer } from "expo-audio";
import * as Haptics from "expo-haptics";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { StyleSheet, useWindowDimensions, View } from "react-native";
import Animated, { FadeIn, FadeInUp } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Path } from "react-native-svg";

import { AppText } from "@/components/app-text";
import { Confetti } from "@/components/confetti";
import { Master } from "@/features/puzzle/mentor/master";
import { NO_WATCH } from "@/features/puzzle/mentor/master-cues";
import { PuzzleButton } from "@/features/puzzle/puzzle-ui";
import { Eyebrow } from "@/features/puzzle/streak-parts";
import { useSoundEnabled } from "@/features/settings/sound-setting";
import type { TitlePlace } from "@/features/titles/title-rules";
import { useTitleText } from "@/features/titles/use-title-text";
import { colors, playFonts, puzzleColors, spacing } from "@/theme";

// A new title (specs/035-title-bar): full screen, the old Master cheering under his bubble, the title, and
// the only confetti of a puzzle's end. After the result and before the streak screens; or on the map, when
// the brushes came with a guess or a sync.

const VICTORY = require("../../../assets/audio/bolum_zaferi.wav");
const MAX_CONTENT = 460;
const CHEER_MS = 500;
const MAX_FONT_SCALE = 1.2;

/** Fills its parent. Only Continue (or Android back, handled by the parent) takes it away. */
export function TitleCelebration({ place, onContinue }: { place: TitlePlace; onContinue: () => void }) {
  const { t } = useTranslation();
  const text = useTitleText();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const soundOn = useSoundEnabled();
  const victory = useAudioPlayer(VICTORY);
  const [cheering, setCheering] = useState(false);

  useEffect(() => {
    if (soundOn) {
      try {
        victory.play();
      } catch {
        // A missed sound is fine, a crash is not.
      }
    }
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
    const timer = setTimeout(() => setCheering(true), CHEER_MS);
    return () => clearTimeout(timer);
    // Once per showing.
  }, []);

  const contentWidth = Math.min(width - 2 * spacing.xl, MAX_CONTENT);
  const master = Math.round(Math.min(contentWidth, height * 0.36));
  const line = t(`titles.celebration.lines.${place.slug}`);

  return (
    <Animated.View
      entering={FadeIn.duration(250)}
      style={[styles.screen, { paddingTop: insets.top + spacing.md, paddingBottom: insets.bottom + spacing.lg }]}
      accessibilityViewIsModal
    >
      <Eyebrow title={t("titles.celebration.eyebrow")} width={contentWidth} />
      <View style={styles.hero}>
        <Animated.View entering={FadeInUp.delay(200).duration(300)} style={[styles.bubble, { maxWidth: contentWidth }]}>
          <AppText style={styles.line} maxFontSizeMultiplier={MAX_FONT_SCALE}>
            {line}
          </AppText>
          <Svg width={26} height={16} viewBox="0 0 26 16" style={styles.tail}>
            <Path d="M0 0H26L13 16Z" fill={puzzleColors.bubble} />
          </Svg>
        </Animated.View>
        <Master watch={cheering ? CHEER : NO_WATCH} said={line} style={{ width: master, height: master }} />
        <Animated.View entering={FadeInUp.delay(350).duration(300)}>
          <AppText style={styles.title} numberOfLines={1} adjustsFontSizeToFit maxFontSizeMultiplier={MAX_FONT_SCALE} accessibilityRole="header">
            {text.name(place)}
          </AppText>
        </Animated.View>
      </View>
      <View style={{ width: contentWidth }}>
        <PuzzleButton title={t("titles.celebration.continue")} onPress={onContinue} />
      </View>
      <Confetti x={width / 2} y={height * 0.42} delay={200} />
    </Animated.View>
  );
}

/** A solve makes the Master celebrate. */
const CHEER = { ...NO_WATCH, solved: true };

const styles = StyleSheet.create({
  screen: { position: "absolute", top: 0, right: 0, bottom: 0, left: 0, zIndex: 11, alignItems: "center", backgroundColor: colors.background },
  hero: { flex: 1, alignItems: "center", justifyContent: "center" },
  bubble: { paddingHorizontal: spacing.lg, paddingVertical: spacing.md, borderRadius: 22, backgroundColor: puzzleColors.bubble, marginBottom: spacing.sm },
  tail: { position: "absolute", bottom: -14, alignSelf: "center" },
  line: { fontFamily: playFonts.bodyBold, fontSize: 20, lineHeight: 26, color: puzzleColors.bubbleText, textAlign: "center" },
  title: { fontFamily: playFonts.heading, fontSize: 52, lineHeight: 60, color: colors.text, textAlign: "center" },
});
