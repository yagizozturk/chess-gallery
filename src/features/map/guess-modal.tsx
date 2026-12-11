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
import { Rosette } from "@/features/map/art";
import { colors, fonts, mapColors, radius, spacing, typography } from "@/theme";

type GuessModalProps = {
  sectionId: string;
  visible: boolean;
  /** Called when the modal closes; `result` is the guess outcome if one was made. */
  onClose: (result: GuessResult | null) => void;
  /** iOS only: the modal has left the screen (another one can open now). */
  onDismissed?: () => void;
};

/** Free-text guess of the painting (guess_painting), with the outcome animated in place. */
export function GuessModal({ sectionId, visible, onClose, onDismissed }: GuessModalProps) {
  const { t } = useTranslation();
  const guess = useGuessPainting();
  const [text, setText] = useState("");
  const shake = useSharedValue(0);

  useEffect(() => {
    if (visible) {
      setText("");
      guess.reset();
    }
  }, [visible]);

  const result = guess.data ?? null;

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
        <Animated.View style={[styles.card, shakeStyle]}>
          {result?.is_correct ? (
            <View style={styles.result}>
              <Animated.View entering={ZoomIn.springify().damping(12)}>
                <Rosette size={64} />
              </Animated.View>
              <AppText variant="label">{t("guess.correctTitle")}</AppText>
              <AppText style={styles.paintingTitle}>{result.painting?.title}</AppText>
              <AppText variant="subtitle">{result.painting?.artist}</AppText>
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
              <Button title={t("common.close")} onPress={() => onClose(result)} />
            </View>
          ) : (
            <View style={styles.form}>
              <AppText variant="title">{t("guess.title")}</AppText>
              <AppText variant="caption">{t("guess.hint")}</AppText>
              <TextInput
                value={text}
                onChangeText={setText}
                placeholder={t("guess.placeholder")}
                placeholderTextColor={colors.textMuted}
                autoFocus
                autoCorrect={false}
                maxLength={200}
                returnKeyType="send"
                onSubmitEditing={submit}
                editable={!result}
                style={styles.input}
                accessibilityLabel={t("guess.placeholder")}
              />
              {result ? (
                <View style={styles.wrong}>
                  <AppText variant="button" style={styles.wrongTitle}>
                    {t("guess.wrongTitle")}
                  </AppText>
                  <AppText variant="caption" style={styles.centerText}>
                    {t("guess.wrongBody", { count: result.tiles_until_next_guess })}
                  </AppText>
                </View>
              ) : null}
              {guess.error ? (
                <AppText variant="caption" style={styles.error}>
                  {t("guess.error", { message: guess.error.message })}
                </AppText>
              ) : null}
              {result ? (
                <Button title={t("common.close")} variant="secondary" onPress={() => onClose(result)} />
              ) : (
                <Button title={t("guess.submit")} loading={guess.isPending} disabled={!text.trim()} onPress={submit} />
              )}
            </View>
          )}
        </Animated.View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: "center", padding: spacing.xl, backgroundColor: "rgba(20, 33, 61, 0.55)" },
  card: {
    backgroundColor: mapColors.parchment,
    borderRadius: radius.lg,
    borderWidth: 2,
    borderColor: mapColors.giltDark,
    padding: spacing.xl,
  },
  form: { gap: spacing.md },
  input: {
    ...typography.title,
    fontSize: 24,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1.5,
    borderColor: mapColors.gilt,
    backgroundColor: colors.surface,
  },
  result: { alignItems: "center", gap: spacing.sm },
  paintingTitle: { fontFamily: fonts.displayBold, fontSize: 30, lineHeight: 34, color: colors.navy, textAlign: "center" },
  coinChip: {
    marginTop: spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderRadius: radius.pill,
    backgroundColor: mapColors.giltLight,
    borderWidth: 1.5,
    borderColor: mapColors.giltDark,
  },
  coinText: { color: colors.navy },
  achievementChip: {
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    borderRadius: radius.pill,
    backgroundColor: colors.navy,
  },
  achievementText: { color: colors.goldLight },
  wrong: { alignItems: "center", gap: 2 },
  wrongTitle: { color: colors.danger },
  centerText: { textAlign: "center" },
  error: { color: colors.danger, textAlign: "center" },
});
