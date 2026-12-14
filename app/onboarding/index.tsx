import { router } from "expo-router";
import { ArrowRight, ChessKnight, Grid3x3, Palette, Puzzle, type LucideIcon } from "lucide-react-native";
import { useTranslation } from "react-i18next";
import { StyleSheet, View } from "react-native";

import { PlayButton } from "@/features/onboarding/ui/play-button";
import { PlayCard } from "@/features/onboarding/ui/play-card";
import { PlayScreen } from "@/features/onboarding/ui/play-screen";
import { PlayText } from "@/features/onboarding/ui/play-text";
import { colors, playColors } from "@/theme";

const STEPS = [
  { key: "solve", icon: Puzzle, color: playColors.teal },
  { key: "reveal", icon: Grid3x3, color: playColors.lime },
  { key: "guess", icon: Palette, color: playColors.purple },
] as const satisfies readonly { key: string; icon: LucideIcon; color: string }[];

export default function WelcomeScreen() {
  const { t } = useTranslation();
  return (
    <PlayScreen
      footer={
        <PlayButton
          title={t("onboarding.welcome.start")}
          icon={<ArrowRight size={26} strokeWidth={3.5} color={colors.onYellow} />}
          onPress={() => router.push("/onboarding/level")}
        />
      }
    >
      <PlayCard
        ribbon={t("onboarding.welcome.eyebrow")}
        badge={<ChessKnight size={46} strokeWidth={2.5} color={playColors.onColor} fill={playColors.onColor} />}
      >
        <View>
          <PlayText variant="shout">{t("onboarding.welcome.title")}</PlayText>
          <PlayText variant="body" style={styles.centered}>
            {t("onboarding.welcome.subtitle")}
          </PlayText>
        </View>

        <View style={styles.steps}>
          {STEPS.map(({ key, icon: Icon, color }) => (
            <View key={key} style={styles.step}>
              <View style={styles.tileWrap}>
                <View style={styles.tileShadow} />
                <View style={[styles.tile, { backgroundColor: color }]}>
                  <Icon size={26} strokeWidth={2.75} color={playColors.onColor} />
                </View>
              </View>
              <View style={styles.stepText}>
                <PlayText variant="heading">{t(`onboarding.welcome.${key}Title`)}</PlayText>
                <PlayText variant="caption">{t(`onboarding.welcome.${key}Text`)}</PlayText>
              </View>
            </View>
          ))}
        </View>
      </PlayCard>
    </PlayScreen>
  );
}

const TILE = 52;

const styles = StyleSheet.create({
  centered: { textAlign: "center" },
  steps: { gap: 14, backgroundColor: playColors.well, borderRadius: 22, padding: 16 },
  step: { flexDirection: "row", alignItems: "center", gap: 14 },
  tileWrap: { width: TILE, height: TILE + 5 },
  tileShadow: { position: "absolute", top: 5, width: TILE, height: TILE, borderRadius: 16, backgroundColor: playColors.shadow },
  tile: { width: TILE, height: TILE, borderRadius: 16, alignItems: "center", justifyContent: "center" },
  stepText: { flex: 1, gap: 1 },
});
