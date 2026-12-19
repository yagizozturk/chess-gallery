import Check from "lucide-react-native/icons/check";
import { useTranslation } from "react-i18next";
import { View } from "react-native";

import type { PuzzleType } from "@/api/types";
import { STEP_SIZE, type StepState } from "@/features/map/map-rows";
import { PathButton } from "@/features/map/path-button";
import { type SectionTheme, stepTone } from "@/features/map/section-theme";
import { stepIcon } from "@/features/map/step-icons";
import { StepPulse } from "@/features/map/step-pulse";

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
 * step to play has a ring beating around it, as on Duolingo.
 */
export function StepNode({ number, type, state, theme, onPress, label }: StepNodeProps) {
  const { t } = useTranslation();
  const current = state === "current";
  const colors = stepTone(current ? "open" : state, theme);

  const button = (
    <PathButton
      icon={state === "completed" ? Check : stepIcon(type)}
      colors={colors}
      size={STEP_SIZE}
      onPress={onPress}
      accessibilityLabel={label ?? t("section.step", { n: number, type: t(`section.stepTypes.${type}`) })}
      accessibilityState={current ? { selected: true } : { disabled: state === "locked" }}
    />
  );
  if (!current) return button;

  return (
    <View>
      <StepPulse size={STEP_SIZE} color={colors.top} />
      {button}
    </View>
  );
}
