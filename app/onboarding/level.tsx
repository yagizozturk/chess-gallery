import { Check, Crown, Sparkles } from "lucide-react-native";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { StyleSheet, View } from "react-native";

import { useCompleteOnboarding } from "@/api/onboarding";
import type { StartLevel } from "@/api/types";
import { suggestArtistName } from "@/features/onboarding/artist-names";
import { START_LEVELS } from "@/features/onboarding/levels";
import { Chunky } from "@/components/chunky";
import { PlayButton } from "@/features/onboarding/ui/play-button";
import { PlayCard } from "@/features/onboarding/ui/play-card";
import { PlayScreen } from "@/features/onboarding/ui/play-screen";
import { PlayText } from "@/features/onboarding/ui/play-text";
import { colors, playColors } from "@/theme";

export default function LevelScreen() {
  const { t } = useTranslation();
  const [level, setLevel] = useState<StartLevel | null>(null);
  const completeOnboarding = useCompleteOnboarding();

  // The player gets a generated artist name (made unique by the server) and can change it in Settings.
  // On success the profile query updates and the root guard moves to (tabs).
  const submit = () =>
    level && completeOnboarding.mutate({ startLevel: level, displayName: suggestArtistName() });

  return (
    <PlayScreen
      footer={
        <>
          {completeOnboarding.error ? (
            <PlayText variant="caption" style={styles.error}>
              {t("onboarding.level.error", { message: completeOnboarding.error.message })}
            </PlayText>
          ) : null}
          <PlayButton
            title={t("onboarding.level.submit")}
            icon={<Sparkles size={24} strokeWidth={3} color={colors.onYellow} />}
            disabled={level === null}
            loading={completeOnboarding.isPending}
            onPress={submit}
          />
        </>
      }
    >
      <PlayCard
        ribbon={t("onboarding.level.step")}
        badge={<Crown size={44} strokeWidth={2.5} color={playColors.onColor} fill={playColors.onColor} />}
      >
        <View style={styles.header}>
          <PlayText variant="title" style={styles.title}>
            {t("onboarding.level.title")}
          </PlayText>
          <PlayText variant="caption" style={styles.centered}>
            {t("onboarding.level.hint")}
          </PlayText>
        </View>

        <View style={styles.options} accessibilityRole="radiogroup">
          {START_LEVELS.map((option) => {
            const selected = level === option;
            return (
              <Chunky
                key={option}
                color={selected ? playColors.teal : playColors.well}
                depth={5}
                radius={18}
                accessibilityRole="radio"
                accessibilityState={{ selected }}
                onPress={() => setLevel(option)}
                faceStyle={styles.option}
              >
                <View style={styles.optionText}>
                  <PlayText variant="heading" style={selected && styles.onColor}>
                    {t(`levels.${option}.title`)}
                  </PlayText>
                  <PlayText variant="caption" style={selected && styles.onColorSoft}>
                    {t(`levels.${option}.description`)}
                  </PlayText>
                </View>
                <View style={[styles.check, selected && styles.checkOn]}>
                  {selected ? <Check size={18} strokeWidth={4} color={playColors.teal} /> : null}
                </View>
              </Chunky>
            );
          })}
        </View>
      </PlayCard>
    </PlayScreen>
  );
}

const styles = StyleSheet.create({
  header: { gap: 6 },
  title: { color: playColors.coral, fontSize: 30, lineHeight: 36 },
  centered: { textAlign: "center" },
  options: { gap: 6 },
  option: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 12, paddingHorizontal: 16 },
  optionText: { flex: 1, gap: 1 },
  onColor: { color: playColors.onColor },
  onColorSoft: { color: "rgba(255, 255, 255, 0.9)" },
  check: {
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 3,
    borderColor: colors.border,
    alignItems: "center",
    justifyContent: "center",
  },
  checkOn: { backgroundColor: playColors.onColor, borderColor: playColors.onColor },
  error: { color: playColors.coralDark, textAlign: "center" },
});
