import { Pressable, StyleSheet, View } from "react-native";
import { useTranslation } from "react-i18next";

import { AppText } from "@/components/app-text";
import { CheckGlyph, KnightToken, LockGlyph, StarGlyph } from "@/features/map/art";
import { PulseHalo } from "@/features/map/pulse-halo";
import { colors, fonts, mapColors } from "@/theme";

const HALO_SPREAD = 12;

export type StepState = "completed" | "active" | "locked";

export const STEP_SIZE = { normal: 58, active: 78, final: 96 } as const;

export function stepSize(state: StepState, isFinal: boolean): number {
  if (isFinal) return STEP_SIZE.final;
  return state === "active" ? STEP_SIZE.active : STEP_SIZE.normal;
}

type StepNodeProps = { number: number; state: StepState; isFinal: boolean; onPress: () => void };

/** A step on the section map. The final step is a larger framed "Final Reveal". */
export function StepNode({ number, state, isFinal, onPress }: StepNodeProps) {
  const { t } = useTranslation();
  const size = stepSize(state, isFinal);
  const shape = isFinal ? { borderRadius: 18 } : { borderRadius: size / 2 };

  const palette =
    state === "completed"
      ? { fill: mapColors.gilt, ring: mapColors.giltDark }
      : state === "active"
        ? { fill: colors.surface, ring: mapColors.walnut }
        : { fill: mapColors.stoneLight, ring: mapColors.stone };

  return (
    <View style={styles.wrapper}>
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={isFinal ? t("section.finalReveal") : t("section.step", { n: number })}
        accessibilityState={{ disabled: state === "locked", selected: state === "active" }}
        style={({ pressed }) => [{ width: size, height: size }, pressed && styles.pressed]}
      >
        {state === "active" ? <PulseHalo radius={isFinal ? 22 + HALO_SPREAD : size / 2 + HALO_SPREAD} style={styles.halo} /> : null}
        <View
          style={[
            styles.node,
            shape,
            { backgroundColor: palette.fill, borderColor: palette.ring, borderWidth: state === "active" ? 4 : 3 },
            isFinal && styles.finalNode,
          ]}
        >
          {isFinal ? <View style={[styles.finalInner, { borderColor: palette.ring }]} /> : null}
          {state === "active" ? (
            <KnightToken size={size * 0.62} />
          ) : state === "completed" ? (
            isFinal ? <StarGlyph size={size * 0.45} color={colors.surface} /> : <CheckGlyph size={size * 0.42} />
          ) : isFinal ? (
            <LockGlyph size={size * 0.38} />
          ) : (
            <AppText style={styles.number}>{number}</AppText>
          )}
        </View>
      </Pressable>
      {isFinal ? (
        <AppText style={[styles.finalLabel, state === "locked" && styles.mutedLabel]}>{t("section.finalReveal")}</AppText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { alignItems: "center", gap: 6 },
  pressed: { transform: [{ scale: 0.94 }] },
  halo: { margin: -HALO_SPREAD },
  node: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#3B2A18",
    shadowOpacity: 0.25,
    shadowRadius: 5,
    shadowOffset: { width: 0, height: 3 },
  },
  finalNode: { borderWidth: 5 },
  finalInner: { position: "absolute", top: 7, left: 7, right: 7, bottom: 7, borderWidth: 1.5, borderRadius: 11, opacity: 0.6 },
  number: { fontFamily: fonts.display, fontSize: 22, color: "#6E675C" },
  finalLabel: { fontFamily: fonts.displayBold, fontSize: 18, color: mapColors.ink, letterSpacing: 0.5 },
  mutedLabel: { color: "#8A8378" },
});
