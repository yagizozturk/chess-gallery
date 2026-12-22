import Check from "lucide-react-native/icons/check";
import Play from "lucide-react-native/icons/play";
import { useTranslation } from "react-i18next";

import type { PuzzleType } from "@/api/types";
import { STEP_SIZE, type StepState } from "@/features/map/map-rows";
import { PathButton } from "@/features/map/path-button";
import { type SectionTheme, stepTone } from "@/features/map/section-theme";
import { stepIcon } from "@/features/map/step-icons";
import { StepPulse } from "@/features/map/step-pulse";
import { currentStepColors } from "@/theme";

type StepNodeProps = {
  number: number;
  type: PuzzleType;
  state: StepState;
  theme: SectionTheme;
  onPress: () => void;
  /** In place of "Step n, type": the final step by its painting says "Final Reveal". */
  label?: string;
};

/**
 * A step on the map: a coin whose colour says the state (section-theme.ts stepTone): solved in the section's
 * bright colour with a white tick, playable bright with its type's icon, locked grey with a faint icon. The
 * step to play is gold in every section, a white play triangle on it and a golden glow breathing round it.
 */
export function StepNode({ number, type, state, theme, onPress, label }: StepNodeProps) {
  const { t } = useTranslation();
  const current = state === "current";
  const colors = current ? currentStepColors : stepTone(state, theme);

  return (
    <PathButton
      icon={current ? Play : state === "completed" ? Check : stepIcon(type)}
      iconFilled={current}
      colors={colors}
      size={STEP_SIZE}
      under={current ? <StepPulse size={STEP_SIZE} color={currentStepColors.glow} /> : null}
      onPress={onPress}
      accessibilityLabel={label ?? t("section.step", { n: number, type: t(`section.stepTypes.${type}`) })}
      accessibilityState={current ? { selected: true } : { disabled: state === "locked" }}
    />
  );
}
