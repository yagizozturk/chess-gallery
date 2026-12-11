import Picture from "lucide-react-native/icons/image";
import { useTranslation } from "react-i18next";
import { StyleSheet, View } from "react-native";

import type { PuzzleType } from "@/api/types";
import { AppText } from "@/components/app-text";
import { FINAL_SIZE, STEP_SIZE, type StepState } from "@/features/map/map-rows";
import { PathButton, type PathButtonColors, pathButtonHeight } from "@/features/map/path-button";
import { PulseHalo } from "@/features/map/pulse-halo";
import type { SectionTheme } from "@/features/map/section-theme";
import { stepIcon } from "@/features/map/step-icons";
import { fonts, stepColors } from "@/theme";

// The halo of the current step stays inside its row (STEP_HEIGHT): the next row would paint over it.
const HALO_SPREAD = 4;

type StepNodeProps = {
  number: number;
  type: PuzzleType;
  state: StepState;
  isFinal: boolean;
  theme: SectionTheme;
  onPress: () => void;
};

/**
 * A step on the map. Its icon says the type, its colour the state: solved in gold, playable in the
 * section's colour, locked in grey. The final one is larger and always shows a picture.
 */
export function StepNode({ number, type, state, isFinal, theme, onPress }: StepNodeProps) {
  const { t } = useTranslation();
  const size = isFinal ? FINAL_SIZE : STEP_SIZE;
  const height = pathButtonHeight(size);
  const colors: PathButtonColors =
    state === "completed"
      ? stepColors.completed
      : state === "locked"
        ? stepColors.locked
        : { top: theme.accent, base: theme.accentDark, icon: "#FFFFFF" };

  const label = isFinal ? t("section.finalReveal") : t("section.step", { n: number, type: t(`section.stepTypes.${type}`) });

  return (
    <View style={styles.wrapper}>
      <View>
        {state === "current" ? (
          // A round halo, squashed to the button's oval.
          <View
            pointerEvents="none"
            style={[styles.halo, { width: size, height: size, top: (height - size) / 2, transform: [{ scaleY: height / size }] }]}
          >
            <PulseHalo radius={size / 2 + HALO_SPREAD} color={theme.accent} style={styles.haloSpread} />
          </View>
        ) : null}
        <PathButton
          icon={isFinal ? Picture : stepIcon(type)}
          colors={colors}
          size={size}
          gloss={state !== "locked"}
          onPress={onPress}
          accessibilityLabel={label}
          accessibilityState={{ disabled: state === "locked", selected: state === "current" }}
        />
      </View>
      {isFinal ? (
        <AppText style={[styles.finalLabel, { color: theme.accentDark }]} maxFontSizeMultiplier={1.3}>
          {t("section.finalReveal")}
        </AppText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { alignItems: "center", gap: 10 },
  halo: { position: "absolute", left: 0 },
  haloSpread: { margin: -HALO_SPREAD },
  finalLabel: { fontFamily: fonts.displayBold, fontSize: 18, letterSpacing: 0.5 },
});
