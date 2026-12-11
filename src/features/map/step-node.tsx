import { Pressable, StyleSheet, View } from "react-native";
import { useTranslation } from "react-i18next";

import { AppText } from "@/components/app-text";
import { CheckGlyph, FrameGlyph, KnightToken } from "@/features/map/art";
import type { StepState } from "@/features/map/map-rows";
import { PulseHalo } from "@/features/map/pulse-halo";
import type { SectionTheme } from "@/features/map/section-theme";
import { colors, fonts, mapColors } from "@/theme";

// The halo of the current step stays inside its row (STEP_HEIGHT): the next row would paint over it.
const HALO_SPREAD = 8;

const SIZE = { normal: 58, current: 72, final: 92 } as const;

export function stepSize(state: StepState, isFinal: boolean): number {
  if (isFinal) return SIZE.final;
  return state === "current" ? SIZE.current : SIZE.normal;
}

type StepNodeProps = { number: number; state: StepState; isFinal: boolean; theme: SectionTheme; onPress: () => void };

/** A step on the map. The final step is a larger square with a framed picture on it. */
export function StepNode({ number, state, isFinal, theme, onPress }: StepNodeProps) {
  const { t } = useTranslation();
  const size = stepSize(state, isFinal);
  const borderRadius = isFinal ? 18 : size / 2;

  const look =
    state === "completed"
      ? { fill: theme.accent, ring: theme.accentDark, glyph: "#FFFFFF" }
      : state === "locked"
        ? { fill: mapColors.stoneLight, ring: mapColors.stone, glyph: "#6E675C" }
        : { fill: colors.surface, ring: theme.accent, glyph: theme.accentDark };

  return (
    <View style={styles.wrapper}>
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={isFinal ? t("section.finalReveal") : t("section.step", { n: number })}
        accessibilityState={{ disabled: state === "locked", selected: state === "current" }}
        style={({ pressed }) => [{ width: size, height: size }, pressed && styles.pressed]}
      >
        {state === "current" ? (
          <PulseHalo radius={borderRadius + HALO_SPREAD} color={theme.accent} style={styles.halo} />
        ) : null}
        <View
          style={[
            styles.node,
            { borderRadius, backgroundColor: look.fill, borderColor: look.ring, borderWidth: isFinal ? 5 : state === "current" ? 4 : 3 },
          ]}
        >
          {isFinal ? (
            <FrameGlyph size={size * 0.56} color={look.glyph} />
          ) : state === "current" ? (
            <KnightToken size={size * 0.62} color={theme.accentDark} />
          ) : state === "completed" ? (
            <CheckGlyph size={size * 0.42} color={look.glyph} />
          ) : (
            <AppText style={[styles.number, { color: look.glyph }]} maxFontSizeMultiplier={1.3}>
              {number}
            </AppText>
          )}
        </View>
      </Pressable>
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
  // System font: the "1" of Cormorant's old-style figures reads as a letter.
  number: { fontSize: 20, fontWeight: "700", fontVariant: ["tabular-nums"] },
  finalLabel: { fontFamily: fonts.displayBold, fontSize: 18, letterSpacing: 0.5 },
});
