import Check from "lucide-react-native/icons/check";
import { useTranslation } from "react-i18next";

import type { PuzzleType } from "@/api/types";
import { KnightMarker } from "@/features/map/knight-marker";
import { STEP_SIZE, type StepState } from "@/features/map/map-rows";
import { PathButton, type PathButtonColors } from "@/features/map/path-button";
import type { SectionTheme } from "@/features/map/section-theme";
import { stepIcon } from "@/features/map/step-icons";
import { stepColors } from "@/theme";

type StepNodeProps = {
  number: number;
  type: PuzzleType;
  state: StepState;
  theme: SectionTheme;
  onPress: () => void;
};

/**
 * A step on the map below the painting. Where the player is, the knight on its pedestal; elsewhere a
 * coin whose colour says the state: solved in gold with a tick, playable in the section's colour, locked
 * dark. Playable and locked steps show their type's icon.
 */
export function StepNode({ number, type, state, theme, onPress }: StepNodeProps) {
  const { t } = useTranslation();
  const label = t("section.step", { n: number, type: t(`section.stepTypes.${type}`) });

  if (state === "current") {
    return <KnightMarker theme={theme} onPress={onPress} accessibilityLabel={label} accessibilityState={{ selected: true }} />;
  }

  const colors: PathButtonColors =
    state === "completed"
      ? stepColors.completed
      : state === "locked"
        ? stepColors.locked
        : { top: theme.accent, base: theme.accentDark, icon: "#FFFFFF" };

  return (
    <PathButton
      icon={state === "completed" ? Check : stepIcon(type)}
      colors={colors}
      size={STEP_SIZE}
      onPress={onPress}
      accessibilityLabel={label}
      accessibilityState={{ disabled: state === "locked" }}
    />
  );
}
