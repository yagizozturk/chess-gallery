import { useAudioPlayer } from "expo-audio";
import * as Haptics from "expo-haptics";
import X from "lucide-react-native/icons/x";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { KeyboardAvoidingView, Modal, Platform, Pressable, StyleSheet, TextInput, View } from "react-native";
import Animated, { useAnimatedStyle, useSharedValue, withSequence, withTiming } from "react-native-reanimated";

import { useGuessPainting } from "@/api/sections";
import type { GuessResult, JourneySection } from "@/api/types";
import { AppText } from "@/components/app-text";
import { Button } from "@/components/button";
import { Card, MODAL_EDGE } from "@/components/card";
import { Chunky } from "@/components/chunky";
import { noteSetback } from "@/features/review/review";
import { useSoundEnabled } from "@/features/settings/sound-setting";
import { track } from "@/lib/analytics";
import { colors, playFonts, radius, spacing } from "@/theme";

const VICTORY = require("../../../assets/audio/bolum_zaferi.wav");
/** The X in the card's corner, as on the gallery's locked painting. */
const CLOSE = 48;

type GuessModalProps = {
  section: JourneySection;
  /** The section's place on the map, from 1 (analytics). */
  number: number;
  visible: boolean;
  /** Called when the modal closes; `result` is the guess outcome if one was made. */
  onClose: (result: GuessResult | null) => void;
  /** iOS only: the modal has left the screen (another one can open now). */
  onDismissed?: () => void;
};

/**
 * Free-text guess of the painting (guess_painting). Guesses are not limited: a wrong one shakes the
 * card and the player tries again. A right one closes it at once, to the sound of victory: the map
 * opens the painting full screen, with confetti. The X in the corner, a tap beside the card or Android
 * back close it.
 */
export function GuessModal({ section, number, visible, onClose, onDismissed }: GuessModalProps) {
  const sectionId = section.section_id;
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

  // The painting is named: the victory sound plays, the phone cheers and the card makes way for it.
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
    onClose(result);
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
    if (!value || guess.isPending) return;
    // Guessing opens no tile: the count now is the count the guess was made from.
    const tiles = { section_number: number, tiles_open: section.tiles_open, total_tiles: section.total_tiles };
    guess.mutate(
      { sectionId, text: value },
      {
        onSuccess: (answer) => {
          track("guess_made", { ...tiles, correct: answer.is_correct });
          if (answer.is_correct) track("section_completed", { ...tiles, method: "guess" });
          // A wrong guess is a setback: no review prompt right after it.
          else noteSetback();
        },
        onError: () => noteSetback(),
      },
    );
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={() => onClose(result)} onDismiss={onDismissed}>
      <KeyboardAvoidingView style={styles.backdrop} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <Pressable style={StyleSheet.absoluteFill} onPress={() => onClose(result)} accessibilityLabel={t("common.close")} />
        <Animated.View style={shakeStyle}>
          <Card style={styles.card} edge={MODAL_EDGE}>
            <View style={styles.form}>
              <AppText variant="title" style={[styles.centerText, styles.title]}>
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
            <Chunky
              color={colors.violet}
              edgeColor={colors.violetEdge}
              depth={4}
              radius={CLOSE / 2}
              onPress={() => onClose(result)}
              accessibilityLabel={t("common.close")}
              hitSlop={8}
              style={styles.close}
              faceStyle={styles.closeFace}
            >
              <X size={26} strokeWidth={3.5} color={colors.text} />
            </Chunky>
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
  wrong: { alignItems: "center", gap: 2 },
  wrongTitle: { color: colors.danger },
  centerText: { textAlign: "center" },
  // Clear of the X in the corner.
  title: { marginHorizontal: CLOSE - spacing.md },
  close: { position: "absolute", top: spacing.md, right: spacing.md },
  closeFace: { width: CLOSE, height: CLOSE, alignItems: "center", justifyContent: "center" },
  error: { color: colors.danger, textAlign: "center" },
});
