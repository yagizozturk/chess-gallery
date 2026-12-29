import { useAudioPlayer } from "expo-audio";
import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import { StyleSheet, useWindowDimensions, View } from "react-native";
import Animated, { FadeIn } from "react-native-reanimated";

import type { BonusStart, BonusVerdict, OpeningVerdict } from "@/api/types";
import { AppText } from "@/components/app-text";
import { Button } from "@/components/button";
import { Card } from "@/components/card";
import { Confetti } from "@/components/confetti";
import { popupEntering } from "@/components/popup-motion";
import { GameBadge } from "@/features/bonus/bonus-art";
import { RewardLines } from "@/features/bonus/reward-lines";
import { PuzzleButton } from "@/features/puzzle/puzzle-ui";
import { useSoundEnabled } from "@/features/settings/sound-setting";
import { colors, spacing } from "@/theme";

const VICTORY = require("../../../assets/audio/bolum_zaferi.wav");
const BADGE = 104;

type BonusResultProps = {
  start: BonusStart;
  verdict: BonusVerdict | OpeningVerdict;
  /** A new try is being asked for. */
  starting: boolean;
  onAgain: () => void;
  onContinue: () => void;
};

/** Over the game once it ends: the prize of a first win, or another try (specs/036-bonus-games). */
export function BonusResult({ start, verdict, starting, onAgain, onContinue }: BonusResultProps) {
  const { t } = useTranslation();
  const { width, height } = useWindowDimensions();
  const soundOn = useSoundEnabled();
  const victory = useAudioPlayer(VICTORY);
  const won = verdict.status === "won";
  // Only an opening has one, and may be tried again after a win: a perfect test pays more.
  const accuracy = "accuracy" in verdict ? verdict.accuracy : null;
  const perfect = accuracy === 100;

  // Once, when the result opens.
  useEffect(() => {
    if (!won || !soundOn) return;
    try {
      victory.play();
    } catch {
      // Released: a missed sound is fine.
    }
  }, []);

  const lost = start.type === "opening" ? t("bonus.opening.lost", { pass: start.pass_percent }) : t("bonus.lostBody");
  return (
    <Animated.View entering={FadeIn.duration(200)} style={styles.backdrop} accessibilityViewIsModal>
      <Animated.View entering={popupEntering} style={styles.host}>
        <Card style={styles.card}>
          <GameBadge game={start.type} size={BADGE} />
          <AppText variant="hero" style={styles.center} accessibilityRole="header">
            {t(perfect ? "bonus.perfectTitle" : won ? "bonus.wonTitle" : "bonus.lostTitle")}
          </AppText>
          {accuracy !== null ? <AppText variant="subtitle">{t("bonus.accuracy", { percent: accuracy })}</AppText> : null}
          {verdict.reward ? <RewardLines reward={verdict.reward} /> : <AppText style={styles.body}>{won ? t("bonus.alreadyWon") : lost}</AppText>}
          <View style={styles.buttons}>
            {won ? (
              <>
                <PuzzleButton title={t("bonus.continue")} onPress={onContinue} />
                {accuracy !== null && !perfect ? (
                  <Button title={t("bonus.tryPerfect")} variant="secondary" onPress={onAgain} loading={starting} />
                ) : null}
              </>
            ) : (
              <>
                <PuzzleButton title={t("bonus.tryAgain")} onPress={onAgain} loading={starting} />
                <Button title={t("bonus.skip")} variant="secondary" onPress={onContinue} />
              </>
            )}
          </View>
        </Card>
      </Animated.View>
      {won ? <Confetti x={width / 2} y={height * 0.4} /> : null}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  backdrop: { ...StyleSheet.absoluteFill, zIndex: 5, justifyContent: "center", padding: spacing.xl, backgroundColor: colors.backdrop },
  host: { alignSelf: "center", width: "100%", maxWidth: 420 },
  card: { alignItems: "center", padding: spacing.xl },
  center: { textAlign: "center" },
  body: { textAlign: "center", color: colors.textMuted },
  buttons: { alignSelf: "stretch", gap: spacing.md, marginTop: spacing.sm },
});
