import { Image } from "expo-image";
import { router } from "expo-router";
import { ArrowRight, Check } from "lucide-react-native";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { useCompleteOnboarding } from "@/api/onboarding";
import type { StartLevel } from "@/api/types";
import { BackButton } from "@/components/back-button";
import { Chunky } from "@/components/chunky";
import { suggestArtistName } from "@/features/onboarding/artist-names";
import { START_LEVELS } from "@/features/onboarding/levels";
import { PlayButton } from "@/features/onboarding/ui/play-button";
import { track } from "@/lib/analytics";
import { levelColors, playColors, playFonts } from "@/theme";

const LISA = require("../../assets/level/lisa-wo-board.png");

/** A level, or "new": new to chess, a beginner who gets "Learn the Basics" first (specs/038-learn-the-basics). */
type Choice = "new" | StartLevel;
const CHOICES: readonly Choice[] = ["new", ...START_LEVELS];

const PIECES: Record<Choice, number> = {
  new: require("../../assets/level/level-new.png"),
  beginner: require("../../assets/level/level-pawn.png"),
  easy: require("../../assets/level/level-knight.png"),
  medium: require("../../assets/level/level-bishop.png"),
  hard: require("../../assets/level/level-rook.png"),
  expert: require("../../assets/level/level-queen.png"),
};

/**
 * The second screen: Lisa over the question, one card per level with its piece, Continue. The selected
 * card turns violet in a yellow frame with a yellow tick. Lisa shrinks first on short screens; the page
 * scrolls only when even that is not enough.
 */
export default function LevelScreen() {
  const { t } = useTranslation();
  const [choice, setChoice] = useState<Choice | null>(null);
  const completeOnboarding = useCompleteOnboarding();

  // The player gets a generated artist name (made unique by the server) and can change it on the Profile.
  // On success the profile query updates and the root guard moves to (tabs).
  const submit = () => {
    if (!choice) return;
    const newToChess = choice === "new";
    const level = newToChess ? "beginner" : choice;
    completeOnboarding.mutate(
      { startLevel: level, newToChess, displayName: suggestArtistName() },
      { onSuccess: () => track("onboarding_completed", { level }) },
    );
  };

  const accent = t("onboarding.level.titleAccent");
  const [before, after = ""] = t("onboarding.level.title", { accent: "\u0000" }).split("\u0000");

  return (
    <SafeAreaView style={styles.root} edges={["top", "bottom"]}>
      <ScrollView contentContainerStyle={styles.content} bounces={false}>
        <View style={styles.lisa}>
          <Image source={LISA} style={StyleSheet.absoluteFill} contentFit="contain" accessible={false} />
          <View style={styles.back}>
            <BackButton
              onPress={() => (router.canGoBack() ? router.back() : router.replace("/onboarding"))}
              accessibilityLabel={t("common.back")}
            />
          </View>
        </View>

        <View style={styles.header}>
          <Text style={styles.title} accessibilityRole="header" numberOfLines={1} adjustsFontSizeToFit>
            {before}
            <Text style={styles.titleAccent}>{accent}</Text>
            {after}
          </Text>
          <Text style={styles.subtitle}>{t("onboarding.level.subtitle")}</Text>
        </View>

        <View style={styles.options} accessibilityRole="radiogroup">
          {CHOICES.map((option) => {
            const selected = choice === option;
            return (
              <Chunky
                key={option}
                color={selected ? levelColors.selected : levelColors.card}
                edgeColor={selected ? levelColors.selectedEdge : levelColors.cardEdge}
                depth={4}
                radius={18}
                accessibilityRole="radio"
                accessibilityState={{ selected }}
                onPress={() => setChoice(option)}
                faceStyle={selected ? styles.optionSelected : styles.option}
              >
                <Image source={PIECES[option]} style={styles.piece} contentFit="contain" accessible={false} />
                <View style={styles.optionText}>
                  <Text style={styles.optionTitle} numberOfLines={1} adjustsFontSizeToFit>
                    {t(`levels.${option}.title`)}
                    {option === "new" ? null : <Text style={styles.elo}> {t(`levels.${option}.elo`)}</Text>}
                  </Text>
                  <Text style={styles.description}>{t(`levels.${option}.description`)}</Text>
                </View>
                {selected ? (
                  <View style={[styles.mark, styles.tick]}>
                    <Check size={18} strokeWidth={4} color={levelColors.tick} />
                  </View>
                ) : (
                  <View style={[styles.mark, styles.radio]} />
                )}
              </Chunky>
            );
          })}
        </View>
      </ScrollView>

      <View style={styles.footer}>
        {completeOnboarding.error ? (
          <Text style={styles.error}>{t("onboarding.level.error")}</Text>
        ) : null}
        <PlayButton
          title={t(completeOnboarding.error ? "common.retry" : "onboarding.level.submit")}
          icon={<ArrowRight size={26} strokeWidth={3.5} color={playColors.onButton} />}
          disabled={choice === null}
          loading={completeOnboarding.isPending}
          onPress={submit}
        />
      </View>
    </SafeAreaView>
  );
}

const MARK = 28;

const optionFace = {
  flexDirection: "row",
  alignItems: "center",
  gap: 12,
  minHeight: 80,
  paddingVertical: 10,
  paddingLeft: 12,
  paddingRight: 14,
  borderRadius: 18,
} as const;

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: levelColors.wall },
  content: { flexGrow: 1, paddingHorizontal: 12, paddingTop: 4, paddingBottom: 8 },
  // Grows up to the mockup's size and gives way first when the screen is short.
  lisa: { flexGrow: 1, flexShrink: 0, minHeight: 110, maxHeight: 180 },
  back: { position: "absolute", top: 4, left: 4 },
  header: { alignItems: "center", gap: 4, marginTop: 6, marginBottom: 22, paddingHorizontal: 12 },
  title: { fontFamily: playFonts.display, fontSize: 29, lineHeight: 36, color: levelColors.title, textAlign: "center" },
  titleAccent: { color: levelColors.highlight },
  subtitle: { fontFamily: playFonts.bodyBold, fontSize: 18, lineHeight: 23, color: levelColors.lavender, textAlign: "center" },
  options: { gap: 6 },
  // One pixel more padding inside the thinner rim, so the content does not move when a card is picked.
  option: { ...optionFace, borderWidth: 2, borderColor: levelColors.cardRim, paddingVertical: 11, paddingLeft: 13, paddingRight: 15 },
  optionSelected: { ...optionFace, borderWidth: 3, borderColor: levelColors.selectedRim },
  piece: { width: 52, height: 52 },
  optionText: { flex: 1, gap: 2 },
  optionTitle: { fontFamily: playFonts.display, fontSize: 21, lineHeight: 26, color: levelColors.title },
  elo: { fontFamily: playFonts.bodyBold, fontSize: 15, color: levelColors.lavender },
  description: { fontFamily: playFonts.bodyBold, fontSize: 15, lineHeight: 20, color: levelColors.lavender },
  mark: { width: MARK, height: MARK, borderRadius: MARK / 2, alignItems: "center", justifyContent: "center" },
  radio: { borderWidth: 3, borderColor: levelColors.radio },
  tick: { backgroundColor: levelColors.highlight },
  footer: { paddingHorizontal: 18, paddingBottom: 14, paddingTop: 8, gap: 8 },
  error: { fontFamily: playFonts.body, fontSize: 15, lineHeight: 20, color: playColors.coralDark, textAlign: "center" },
});
