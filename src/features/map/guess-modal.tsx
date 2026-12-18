import { useAudioPlayer } from "expo-audio";
import * as Haptics from "expo-haptics";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { KeyboardAvoidingView, Modal, Platform, Pressable, StyleSheet, TextInput, View } from "react-native";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withTiming,
  ZoomIn,
} from "react-native-reanimated";

import { useGuessPainting } from "@/api/sections";
import type { GuessResult } from "@/api/types";
import { AppText } from "@/components/app-text";
import { Button } from "@/components/button";
import { Card, MODAL_EDGE } from "@/components/card";
import { Trophy } from "@/components/trophy";
import { useSoundEnabled } from "@/features/settings/sound-setting";
import { colors, playFonts, radius, spacing } from "@/theme";

const VICTORY = require("../../../assets/audio/bolum_zaferi.wav");
/** The trophy's Lottie canvas; it takes 70% of that in the card (components/trophy.tsx). */
const TROPHY = 150;

type GuessModalProps = {
  sectionId: string;
  visible: boolean;
  /** Called when the modal closes; `result` is the guess outcome if one was made. */
  onClose: (result: GuessResult | null) => void;
  /** iOS only: the modal has left the screen (another one can open now). */
  onDismissed?: () => void;
};

/** Free-text guess of the painting (guess_painting), with the outcome animated in place. Guesses are not limited: after a wrong one the player tries again. */
export function GuessModal({ sectionId, visible, onClose, onDismissed }: GuessModalProps) {
  const { t } = useTranslation();
  const guess = useGuessPainting();
  const [text, setText] = useState("");
  const shake = useSharedValue(0);
  const soundOn = useSoundEnabled();
  // The puzzle's victory sound, for naming the painting.
  const victory = useAudioPlayer(VICTORY);

  useEffect(() => {
    if (visible) {
      setText("");
      guess.reset();
    }
  }, [visible]);

  const result = guess.data ?? null;

  // The painting is named: the trophy turns, the victory sound plays, the phone cheers.
  useEffect(() => {
    if (!result?.is_correct) return;
    if (soundOn) {
      try {
        victory
          .seekTo(0)
          .then(() => victory.play())
          .catch(() => undefined);
      } catch {
        // A missed sound is fine, a crash is not.
      }
    }
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
    // Once per correct guess, not again when the sound switch changes.
  }, [result]);

  useEffect(() => {
    if (result && !result.is_correct) {
      shake.value = withSequence(
        withTiming(-12, { duration: 50 }),
        withTiming(12, { duration: 70 }),
        withTiming(-8, { duration: 60 }),
        withTiming(8, { duration: 60 }),
        withTiming(0, { duration: 50 }),
      );
    }
  }, [result, shake]);

  const shakeStyle = useAnimatedStyle(() => ({ transform: [{ translateX: shake.value }] }));

  const submit = () => {
    const value = text.trim();
    if (value && !guess.isPending) guess.mutate({ sectionId, text: value });
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={() => onClose(result)} onDismiss={onDismissed}>
      <KeyboardAvoidingView style={styles.backdrop} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <Pressable style={StyleSheet.absoluteFill} onPress={() => onClose(result)} accessibilityLabel={t("common.close")} />
        <Animated.View style={shakeStyle}>
          <Card style={styles.card} edge={MODAL_EDGE}>
            {result?.is_correct ? (
              <View style={styles.result}>
                <Trophy size={TROPHY} entering={ZoomIn.springify().damping(12)} />
                <AppText variant="label">{t("guess.correctTitle")}</AppText>
                <AppText style={styles.paintingTitle}>{result.painting?.title}</AppText>
                <AppText variant="subtitle" style={styles.centerText}>
                  {result.painting?.artist}
                </AppText>
                <Animated.View entering={ZoomIn.delay(250)} style={styles.coinChip}>
                  <AppText variant="button" style={styles.coinText}>
                    {t("common.coins", { count: result.coins })}
                  </AppText>
                </Animated.View>
                {result.achievements.map((key, index) => (
                  <Animated.View key={key} entering={ZoomIn.delay(450 + index * 200)} style={styles.achievementChip}>
                    <AppText variant="caption" style={styles.achievementText}>
                      {t("guess.achievementUnlocked", { name: t(`achievements.${key}` as "achievements.sharp_eye") })}
                    </AppText>
                  </Animated.View>
                ))}
                <View style={styles.resultButton}>
                  <Button title={t("common.close")} onPress={() => onClose(result)} />
                </View>
              </View>
            ) : (
              <View style={styles.form}>
                <AppText variant="title" style={styles.centerText}>
                  {t("guess.title")}
                </AppText>
                <AppText variant="caption" style={styles.centerText}>
                  {t("guess.hint")}
                </AppText>
                <TextInput
                  value={text}
                  onChangeText={setText}
                  placeholder={t("guess.placeholder")}
                  placeholderTextColor={colors.textMuted}
                  selectionColor={colors.violet}
                  keyboardAppearance="dark"
                  autoFocus
                  autoCorrect={false}
                  maxLength={200}
                  returnKeyType="send"
                  onSubmitEditing={submit}
                  style={styles.input}
                  accessibilityLabel={t("guess.placeholder")}
                />
                {result ? (
                  <View style={styles.wrong}>
                    <AppText variant="button" style={styles.wrongTitle}>
                      {t("guess.wrongTitle")}
                    </AppText>
                    <AppText variant="caption" style={styles.centerText}>
                      {t("guess.wrongBody")}
                    </AppText>
                  </View>
                ) : null}
                {guess.error ? (
                  <AppText variant="caption" style={styles.error}>
                    {t("guess.error", { message: guess.error.message })}
                  </AppText>
                ) : null}
                <Button title={t("guess.submit")} loading={guess.isPending} disabled={!text.trim()} onPress={submit} />
              </View>
            )}
          </Card>
        </Animated.View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: "center", padding: spacing.xl, backgroundColor: colors.backdrop },
  card: {
    backgroundColor: colors.surface,
    borderRadius: 26,
    borderWidth: 1.5,
    borderColor: colors.border,
    padding: spacing.xl,
  },
  form: { gap: spacing.md },
  input: {
    fontFamily: playFonts.heading,
    fontSize: 24,
    color: colors.text,
    textAlign: "center",
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderRadius: radius.lg,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.surfaceSunken,
  },
  result: { alignItems: "center", gap: spacing.sm },
  resultButton: { alignSelf: "stretch", marginTop: spacing.sm },
  paintingTitle: { fontFamily: playFonts.heading, fontSize: 30, lineHeight: 36, color: colors.text, textAlign: "center" },
  coinChip: {
    marginTop: spacing.sm,
    marginBottom: spacing.xs,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderRadius: radius.pill,
    backgroundColor: colors.yellow,
    borderBottomWidth: 3,
    borderBottomColor: colors.yellowEdge,
  },
  coinText: { color: colors.onYellow },
  achievementChip: {
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    borderRadius: radius.pill,
    backgroundColor: colors.violet,
    borderBottomWidth: 3,
    borderBottomColor: colors.violetEdge,
  },
  achievementText: { fontFamily: playFonts.bodyBold, color: colors.text },
  wrong: { alignItems: "center", gap: 2 },
  wrongTitle: { color: colors.danger },
  centerText: { textAlign: "center" },
  error: { color: colors.danger, textAlign: "center" },
});
