import { Redirect, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { KeyboardAvoidingView, Platform, Pressable, StyleSheet, TextInput, View } from "react-native";

import { AppText } from "@/components/app-text";
import { Button } from "@/components/button";
import { Screen } from "@/components/screen";
import { useCompleteOnboarding } from "@/api/onboarding";
import { suggestArtistName } from "@/features/onboarding/artist-names";
import { isStartLevel } from "@/features/onboarding/levels";
import { colors, radius, spacing, typography } from "@/theme";

const MAX_NAME_LENGTH = 40;

export default function NameScreen() {
  const { t } = useTranslation();
  const { level } = useLocalSearchParams<{ level?: string }>();
  const [name, setName] = useState("");
  const [suggestion, setSuggestion] = useState(() => suggestArtistName());
  const completeOnboarding = useCompleteOnboarding();

  if (!isStartLevel(level)) return <Redirect href="/onboarding/level" />;

  // An empty field takes the suggestion, so every player has a name on the leaderboard.
  const submit = () =>
    completeOnboarding.mutate({ startLevel: level, displayName: name.trim() || suggestion });
  // On success the profile query updates and the root guard moves to (tabs).

  return (
    <KeyboardAvoidingView style={styles.fill} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <Screen
        scroll
        footer={
          <>
            {completeOnboarding.error ? (
              <AppText variant="caption" style={styles.error}>
                {t("onboarding.name.error", { message: completeOnboarding.error.message })}
              </AppText>
            ) : null}
            <Button title={t("onboarding.name.submit")} loading={completeOnboarding.isPending} onPress={submit} />
          </>
        }
      >
        <View style={styles.header}>
          <AppText variant="label">{t("onboarding.name.step")}</AppText>
          <AppText variant="title">{t("onboarding.name.title")}</AppText>
          <AppText variant="caption">{t("onboarding.name.hint")}</AppText>
        </View>

        <TextInput
          value={name}
          onChangeText={setName}
          placeholder={suggestion}
          placeholderTextColor={colors.textMuted}
          maxLength={MAX_NAME_LENGTH}
          autoCapitalize="words"
          autoCorrect={false}
          returnKeyType="done"
          onSubmitEditing={submit}
          style={styles.input}
          accessibilityLabel={t("onboarding.name.inputLabel")}
        />

        <View style={styles.suggestionRow}>
          <AppText variant="caption">{t("onboarding.name.suggestion")}</AppText>
          <Pressable onPress={() => setName(suggestion)} accessibilityRole="button">
            <AppText variant="subtitle">{suggestion}</AppText>
          </Pressable>
          <Pressable
            onPress={() => setSuggestion((previous) => suggestArtistName(previous))}
            accessibilityRole="button"
            hitSlop={8}
          >
            <AppText variant="caption" style={styles.shuffle}>
              {t("onboarding.name.shuffle")}
            </AppText>
          </Pressable>
        </View>
      </Screen>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, backgroundColor: colors.background },
  header: { gap: spacing.sm, marginTop: spacing.md },
  input: {
    ...typography.title,
    fontSize: 26,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1.5,
    borderColor: colors.gold,
    backgroundColor: colors.surface,
  },
  suggestionRow: { flexDirection: "row", alignItems: "center", flexWrap: "wrap", gap: spacing.sm },
  shuffle: { color: colors.navy, textDecorationLine: "underline" },
  error: { color: colors.danger, textAlign: "center" },
});
