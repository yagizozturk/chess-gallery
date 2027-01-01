import * as Haptics from "expo-haptics";
import type { LucideIcon } from "lucide-react-native";
import Check from "lucide-react-native/icons/check";
import Play from "lucide-react-native/icons/play";
import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import { StyleSheet, View } from "react-native";
import Animated, { css } from "react-native-reanimated";
import Svg, { Circle } from "react-native-svg";

import type { PuzzleType } from "@/api/types";
import { STEP_SIZE, type StepState } from "@/features/map/map-rows";
import { PathButton, type PathButtonColors } from "@/features/map/path-button";
import { type SectionTheme, stepTone } from "@/features/map/section-theme";
import { stepIcon } from "@/features/map/step-icons";
import { StepPulse } from "@/features/map/step-pulse";
import { currentStepColors, darkMapColors } from "@/theme";

/**
 * How a step comes into its state when the player is back from a solve (journey-map.tsx): tick, the solved
 * step turning from the gold step to play into a ticked one; glow, the next step turning from grey to gold.
 */
export type StepEntrance = "tick" | "glow";

type StepNodeProps = {
  number: number;
  type: PuzzleType;
  state: StepState;
  theme: SectionTheme;
  onPress: () => void;
  /** In place of "Step n, type": the final step by its painting says "Final Reveal". */
  label?: string;
  /**
   * The chess piece a lesson is about (specs/038-learn-the-basics), in place of the type's icon. Once the step
   * is reached its face says play or done, and the piece stands in a small badge at its corner.
   */
  piece?: LucideIcon;
  entrance?: StepEntrance;
};

/** The coin dips, then pops past its size and settles. */
const pop = css.keyframes({
  "0%": { transform: [{ scale: 1 }] },
  "30%": { transform: [{ scale: 0.86 }] },
  "65%": { transform: [{ scale: 1.14 }] },
  "100%": { transform: [{ scale: 1 }] },
});
/** The look it had fades away over the new one. */
const fadeOut = css.keyframes({ "0%": { opacity: 1 }, "100%": { opacity: 0 } });
const fadeIn = css.keyframes({ "0%": { opacity: 0 }, "100%": { opacity: 1 } });
/** A ring of the section's colour spreads from the ticked coin and fades. */
const spread = css.keyframes({
  "0%": { transform: [{ scale: 0.9 }], opacity: 0.9 },
  "100%": { transform: [{ scale: 1.8 }], opacity: 0 },
});

/** The solved step's tick: bolder than the other icons' lines, so it reads at a glance. */
const TICK_STROKE = 4.8;
const POP_MS = 480;
const FADE_MS = 220;
/** The look changes as the coin dips. */
const FADE_DELAY_MS = 90;
const SPREAD_MS = 650;
/** The lesson's piece on a reached step. */
const BADGE = 30;

/**
 * A step on the map: a coin whose colour says the state (section-theme.ts stepTone): solved in the section's
 * bright colour with a white tick, locked grey with a faint icon. A step to play is gold in every section, a
 * white play triangle on it and a golden glow breathing round it: the one the map points to (current) and
 * the next step of an earlier section left unfinished, a guessed painting's (open).
 */
export function StepNode({ number, type, state, theme, onPress, label, piece, entrance }: StepNodeProps) {
  const { t } = useTranslation();
  const current = state === "current" || state === "open";
  const colors = current ? currentStepColors : stepTone(state, theme);
  const face = piece ?? stepIcon(type);
  const glow = <StepPulse size={STEP_SIZE} color={currentStepColors.glow} />;

  useEffect(() => {
    if (entrance === "tick") void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  }, [entrance]);

  const button = (
    <PathButton
      icon={current ? Play : state === "completed" ? Check : face}
      iconFilled={current}
      iconStroke={state === "completed" ? TICK_STROKE : undefined}
      shine={state === "completed"}
      colors={colors}
      size={STEP_SIZE}
      under={
        current ? (
          entrance === "glow" ? (
            // The glow comes in slowly once the coin has turned gold.
            <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, fadeInStyle]}>
              {glow}
            </Animated.View>
          ) : (
            glow
          )
        ) : null
      }
      onPress={onPress}
      accessibilityLabel={label ?? t("section.step", { n: number, type: t(`section.stepTypes.${type}`) })}
      accessibilityState={current ? { selected: true } : { disabled: state === "locked" }}
    />
  );
  const badge = piece && state !== "locked" ? <PieceBadge icon={piece} color={theme.accentDark} /> : null;
  if (!entrance) {
    return badge ? (
      <View>
        {button}
        {badge}
      </View>
    ) : (
      button
    );
  }

  // What it looked like before: the gold step to play (tick), or a grey step (glow).
  const before: { colors: PathButtonColors; icon: typeof Play; filled: boolean } =
    entrance === "tick"
      ? { colors: currentStepColors, icon: Play, filled: true }
      : { colors: stepTone("locked", theme), icon: face, filled: false };

  return (
    <View>
      {entrance === "tick" ? (
        <Animated.View pointerEvents="none" style={[styles.ring, spreadStyle]}>
          <Svg width={STEP_SIZE} height={STEP_SIZE}>
            <Circle cx={STEP_SIZE / 2} cy={STEP_SIZE / 2} r={STEP_SIZE / 2 - 3} stroke={theme.accent} strokeWidth={5} fill="none" />
          </Svg>
        </Animated.View>
      ) : null}
      <Animated.View style={popStyle}>
        {button}
        <Animated.View
          pointerEvents="none"
          style={[StyleSheet.absoluteFill, fadeOutStyle]}
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
        >
          <PathButton
            icon={before.icon}
            iconFilled={before.filled}
            colors={before.colors}
            size={STEP_SIZE}
            under={entrance === "tick" ? glow : null}
          />
        </Animated.View>
        {/* Over the fading look: a ticked step had its badge before, a lit one gets it now. */}
        {badge && entrance === "glow" ? (
          <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, fadeInStyle]}>
            {badge}
          </Animated.View>
        ) : (
          badge
        )}
      </Animated.View>
    </View>
  );
}

/** A lesson's piece at the corner of its coin, cut out of the wall. */
function PieceBadge({ icon: Icon, color }: { icon: LucideIcon; color: string }) {
  return (
    <View pointerEvents="none" style={[styles.badge, { backgroundColor: color }]}>
      <Icon size={BADGE * 0.6} strokeWidth={2.4} color="#FFFFFF" />
    </View>
  );
}

const popStyle = { animationName: pop, animationDuration: `${POP_MS}ms`, animationTimingFunction: "ease-out" } as const;
const fadeOutStyle = {
  animationName: fadeOut,
  animationDuration: `${FADE_MS}ms`,
  animationDelay: `${FADE_DELAY_MS}ms`,
  animationFillMode: "both",
} as const;
const fadeInStyle = { animationName: fadeIn, animationDuration: "700ms", animationFillMode: "both" } as const;
const spreadStyle = {
  animationName: spread,
  animationDuration: `${SPREAD_MS}ms`,
  animationDelay: `${FADE_DELAY_MS}ms`,
  animationTimingFunction: "ease-out",
  animationFillMode: "both",
} as const;

const styles = StyleSheet.create({
  // Over the coin's face (the top of the button's box).
  ring: { position: "absolute", left: 0, top: 0, width: STEP_SIZE, height: STEP_SIZE },
  badge: {
    position: "absolute",
    top: -7,
    right: -9,
    width: BADGE,
    height: BADGE,
    borderRadius: BADGE / 2,
    borderWidth: 2.5,
    borderColor: darkMapColors.background,
    alignItems: "center",
    justifyContent: "center",
  },
});
