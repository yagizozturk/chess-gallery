import { useAudioPlayer } from "expo-audio";
import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import { StyleSheet, useWindowDimensions, View } from "react-native";
import Animated, { FadeIn } from "react-native-reanimated";

import type { BonusAnswer, BonusKind } from "@/api/types";
import { AppText } from "@/components/app-text";
import { Button } from "@/components/button";
import { Card } from "@/components/card";
import { Confetti } from "@/components/confetti";
import { popupEntering } from "@/components/popup-motion";
import { BonusArt } from "@/features/bonus/bonus-art";
import { RewardLines } from "@/features/bonus/bonus-intro";
import { PuzzleButton } from "@/features/puzzle/puzzle-ui";
import { useSoundEnabled } from "@/features/settings/sound-setting";
import { colors, spacing } from "@/theme";

const VICTORY = require("../../../assets/audio/bolum_zaferi.wav");
const ART = 120;

type BonusResultProps = { answer: BonusAnswer; kind: BonusKind; starting: boolean; onAgain: () => void; onContinue: () => void };

/** Over the game once it ends: the prize and the badges of a first win, or Try again (specs/034-bonus-games). */
export function BonusResult({ answer, kind, starting, onAgain, onContinue }: BonusResultProps) {
  const { t } = useTranslation();
  const { width, height } = useWindowDimensions();
  const soundOn = useSoundEnabled();
  const victory = useAudioPlayer(VICTORY);
  const won = answer.status === "won";
  const reward = answer.reward;

  // Once, when the result opens.
  useEffect(() => {
    if (!won || !soundOn) return;
    try {
      victory.play();
    } catch {
      // released: a missed sound is fine
    }
  }, []);

  return (
    <Animated.View entering={FadeIn.duration(200)} style={styles.backdrop} accessibilityViewIsModal>
      <Animated.View entering={popupEntering} style={styles.host}>
        <Card style={styles.card}>
          <BonusArt kind={kind} look={won ? "won" : "open"} size={ART} />
          <AppText variant="hero" style={styles.center} accessibilityRole="header">
            {t(won ? "bonus.wonTitle" : "bonus.lostTitle")}
          </AppText>
          {reward ? (
            <>
              <RewardLines coins={reward.coins + reward.achievement_coins} minutes={reward.boost_minutes} multiplier={reward.multiplier} />
              {reward.achievements.map((slug) => (
                <AppText key={slug} variant="subtitle" style={styles.center}>
                  {t("bonus.badge", { name: t(`achievements.${slug}` as "achievements.sharp_eye", { defaultValue: slug }) })}
                </AppText>
              ))}
            </>
          ) : (
            <AppText style={styles.body}>{t(won ? "bonus.alreadyWon" : "bonus.lostBody")}</AppText>
          )}
          <View style={styles.buttons}>
            {won ? (
              <PuzzleButton title={t("bonus.continue")} onPress={onContinue} />
            ) : (
              <>
                <PuzzleButton title={t("bonus.tryAgain")} onPress={onAgain} loading={starting} />
                <Button title={t("bonus.continue")} variant="secondary" onPress={onContinue} />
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
  buttons: { alignSelf: "stretch", gap: spacing.md },
});
