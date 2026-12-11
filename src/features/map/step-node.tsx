import Check from "lucide-react-native/icons/check";
import Picture from "lucide-react-native/icons/image";
import Lock from "lucide-react-native/icons/lock";
import Star from "lucide-react-native/icons/star";
import { useTranslation } from "react-i18next";
import { StyleSheet, View } from "react-native";

import { AppText } from "@/components/app-text";
import { FINAL_SIZE, STEP_SIZE, type StepState } from "@/features/map/map-rows";
import { PathButton, type PathButtonColors, pathButtonHeight } from "@/features/map/path-button";
import { PulseHalo } from "@/features/map/pulse-halo";
import type { SectionTheme } from "@/features/map/section-theme";
import { fonts, stepColors } from "@/theme";

// The halo of the current step stays inside its row (STEP_HEIGHT): the next row would paint over it.
const HALO_SPREAD = 4;

type StepNodeProps = { number: number; state: StepState; isFinal: boolean; theme: SectionTheme; onPress: () => void };

/** A step on the map: solved in gold, playable in the section's colour, locked in grey. The final one is larger. */
export function StepNode({ number, state, isFinal, theme, onPress }: StepNodeProps) {
  const { t } = useTranslation();
  const size = isFinal ? FINAL_SIZE : STEP_SIZE;
  const height = pathButtonHeight(size);
  const playable = state === "current" || state === "open";
  const colors: PathButtonColors =
    state === "completed"
      ? stepColors.completed
      : state === "locked"
        ? stepColors.locked
        : { top: theme.accent, base: theme.accentDark, icon: "#FFFFFF" };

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
          icon={isFinal ? Picture : state === "completed" ? Check : playable ? Star : Lock}
          filledIcon={playable && !isFinal}
          colors={colors}
          size={size}
          gloss={state !== "locked"}
          onPress={onPress}
          accessibilityLabel={isFinal ? t("section.finalReveal") : t("section.step", { n: number })}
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
