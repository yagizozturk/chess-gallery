import { Redirect, useLocalSearchParams } from "expo-router";
import { Palette, Shuffle, Sparkles } from "lucide-react-native";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { KeyboardAvoidingView, Platform, StyleSheet, TextInput, View } from "react-native";

import { useCompleteOnboarding } from "@/api/onboarding";
import { suggestArtistName } from "@/features/onboarding/artist-names";
import { isStartLevel } from "@/features/onboarding/levels";
import { Chunky } from "@/components/chunky";
import { PlayButton } from "@/features/onboarding/ui/play-button";
import { PlayCard } from "@/features/onboarding/ui/play-card";
import { PlayScreen } from "@/features/onboarding/ui/play-screen";
import { PlayText } from "@/features/onboarding/ui/play-text";
import { colors, playColors, playFonts } from "@/theme";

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
      <PlayScreen
        footer={
          <>
            {completeOnboarding.error ? (
              <PlayText variant="caption" style={styles.error}>
                {t("onboarding.name.error", { message: completeOnboarding.error.message })}
              </PlayText>
            ) : null}
            <PlayButton
              title={t("onboarding.name.submit")}
              icon={<Sparkles size={24} strokeWidth={3} color={colors.onYellow} />}
              loading={completeOnboarding.isPending}
              onPress={submit}
            />
          </>
        }
      >
        <PlayCard
          ribbon={t("onboarding.name.step")}
          badge={<Palette size={44} strokeWidth={2.5} color={playColors.onColor} />}
        >
          <View style={styles.header}>
            <PlayText variant="title" style={styles.title}>
              {t("onboarding.name.title")}
            </PlayText>
            <PlayText variant="caption" style={styles.centered}>
              {t("onboarding.name.hint")}
            </PlayText>
          </View>

          <TextInput
            value={name}
            onChangeText={setName}
            placeholder={suggestion}
            placeholderTextColor="rgba(255, 255, 255, 0.3)"
            keyboardAppearance="dark"
            maxLength={MAX_NAME_LENGTH}
            autoCapitalize="words"
            autoCorrect={false}
            returnKeyType="done"
            onSubmitEditing={submit}
            style={styles.input}
            selectionColor={playColors.coral}
            accessibilityLabel={t("onboarding.name.inputLabel")}
          />

          <View style={styles.suggestionRow}>
            <Chunky
              color={playColors.lime}
              depth={5}
              radius={999}
              style={styles.fill}
              faceStyle={styles.pill}
              onPress={() => setName(suggestion)}
              accessibilityLabel={`${t("onboarding.name.suggestion")} ${suggestion}`}
            >
              <PlayText variant="caption" style={styles.pillLabel}>
                {t("onboarding.name.suggestion")}
              </PlayText>
              <PlayText variant="heading" style={styles.pillName} numberOfLines={1}>
                {suggestion}
              </PlayText>
            </Chunky>
            <Chunky
              color={playColors.purple}
              depth={5}
              radius={16}
              faceStyle={styles.shuffle}
              hitSlop={6}
              onPress={() => setSuggestion((previous) => suggestArtistName(previous))}
              accessibilityLabel={t("onboarding.name.shuffle")}
            >
              <Shuffle size={24} strokeWidth={3} color={playColors.onColor} />
            </Chunky>
          </View>
        </PlayCard>
      </PlayScreen>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  header: { gap: 6 },
  title: { color: playColors.coral, fontSize: 30, lineHeight: 36 },
  centered: { textAlign: "center" },
  input: {
    fontFamily: playFonts.heading,
    fontSize: 30,
    color: playColors.ink,
    textAlign: "center",
    paddingHorizontal: 16,
    paddingVertical: 18,
    borderRadius: 22,
    backgroundColor: playColors.well,
  },
  suggestionRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  pill: { flexDirection: "row", alignItems: "baseline", justifyContent: "center", gap: 6, minHeight: 50, paddingHorizontal: 18, paddingTop: 12 },
  pillLabel: { color: colors.onYellow, fontFamily: playFonts.bodyBold },
  pillName: { color: colors.onYellow, flexShrink: 1 },
  shuffle: { width: 50, height: 50, alignItems: "center", justifyContent: "center" },
  error: { color: playColors.coralDark, textAlign: "center" },
});
