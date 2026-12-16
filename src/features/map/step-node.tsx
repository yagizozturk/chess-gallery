import Check from "lucide-react-native/icons/check";
import { useTranslation } from "react-i18next";

import type { PuzzleType } from "@/api/types";
import { KnightMarker } from "@/features/map/knight-marker";
import { STEP_SIZE, type StepState } from "@/features/map/map-rows";
import { PathButton, type PathButtonColors } from "@/features/map/path-button";
import { type SectionTheme, stepTone } from "@/features/map/section-theme";
import { stepIcon } from "@/features/map/step-icons";

type StepNodeProps = {
  number: number;
  type: PuzzleType;
  state: StepState;
  theme: SectionTheme;
  onPress: () => void;
};

/**
 * A step on the map below the painting. Where the player is, the knight on its pedestal; elsewhere a
 * coin whose colour says the state (section-theme.ts stepTone): solved in the section's bright colour
 * with a white tick, playable bright with its type's icon, locked grey with a faint icon.
 */
export function StepNode({ number, type, state, theme, onPress }: StepNodeProps) {
  const { t } = useTranslation();
  const label = t("section.step", { n: number, type: t(`section.stepTypes.${type}`) });

  if (state === "current") {
    return <KnightMarker onPress={onPress} accessibilityLabel={label} accessibilityState={{ selected: true }} />;
  }

  const colors: PathButtonColors = stepTone(state, theme);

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
