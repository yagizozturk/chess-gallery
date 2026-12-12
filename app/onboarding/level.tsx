import { router } from "expo-router";
import { ArrowRight, Check, Crown } from "lucide-react-native";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { StyleSheet, View } from "react-native";

import type { StartLevel } from "@/api/types";
import { START_LEVELS } from "@/features/onboarding/levels";
import { Chunky } from "@/features/onboarding/ui/chunky";
import { PlayButton } from "@/features/onboarding/ui/play-button";
import { PlayCard } from "@/features/onboarding/ui/play-card";
import { PlayScreen } from "@/features/onboarding/ui/play-screen";
import { PlayText } from "@/features/onboarding/ui/play-text";
import { playColors } from "@/theme";

export default function LevelScreen() {
  const { t } = useTranslation();
  const [level, setLevel] = useState<StartLevel | null>(null);

  return (
    <PlayScreen
      footer={
        <PlayButton
          title={t("onboarding.level.continue")}
          icon={<ArrowRight size={26} strokeWidth={3.5} color={playColors.onColor} />}
          disabled={level === null}
          onPress={() => level && router.push({ pathname: "/onboarding/name", params: { level } })}
        />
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
    borderColor: "rgba(74, 63, 85, 0.2)",
    alignItems: "center",
    justifyContent: "center",
  },
  checkOn: { backgroundColor: playColors.onColor, borderColor: playColors.onColor },
});
