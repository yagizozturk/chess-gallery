import X from "lucide-react-native/icons/x";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { StyleSheet, View, type ViewStyle } from "react-native";

import type { PaintingFact } from "@/api/types";
import { AppText } from "@/components/app-text";
import { Chunky } from "@/components/chunky";
import { MuseumIcon } from "@/features/painting/art";
import { type CardContent, factColor } from "@/features/painting/facts";
import { FRAME_GOLD, FRAME_MAT } from "@/features/painting/layout";
import { colors, darkMapColors, paintingScreenColors, playFonts, radius, spacing } from "@/theme";

// The parts the three painting screens share (specs/032-painting-screens).

/** Text on these screens grows with the system's text size, up to this. Nothing is cut: lines wrap. */
export const MAX_FONT_SCALE = 1.4;
export const TOP_BUTTON = 48;

/** The round white close button at the top left (the map's viewer had it first). */
export function CloseButton({ onPress }: { onPress: () => void }) {
  const { t } = useTranslation();
  return (
    <Chunky
      color={darkMapColors.button}
      edgeColor={darkMapColors.buttonEdge}
      depth={4}
      radius={TOP_BUTTON / 2}
      onPress={onPress}
      hitSlop={8}
      accessibilityLabel={t("common.close")}
      faceStyle={styles.close}
    >
      <X size={24} strokeWidth={3.5} color={darkMapColors.buttonIcon} />
    </Chunky>
  );
}

/** A painting in its gold frame: a gold edge, a thin cream mat, a soft shadow. children: the painting at its own size. */
export function GoldFrame({ children, style }: { children: ReactNode; style?: ViewStyle }) {
  return (
    <View style={[styles.frame, style]}>
      <View style={styles.canvas}>{children}</View>
    </View>
  );
}

/** The museum and its city, after the gold temple. */
export function MuseumLine({ museum, color = colors.text }: { museum: string; color?: string }) {
  return (
    <View style={styles.museum}>
      <MuseumIcon size={24} />
      <AppText style={[styles.museumText, { color }]} maxFontSizeMultiplier={MAX_FONT_SCALE}>
        {museum}
      </AppText>
    </View>
  );
}

/**
 * The card under the painting (the gallery, "Behind the painting"): two or three facts, each a coloured
 * heading (green, yellow, lilac) over a line or two, thin rules between them. A painting without facts
 * shows its description; without either, no card (content null).
 */
export function FactCard({ content }: { content: CardContent }) {
  if (!content) return null;
  return (
    <View style={styles.card}>
      {content.kind === "facts" ? (
        content.facts.map((fact, index) => <Fact key={index} fact={fact} index={index} first={index === 0} />)
      ) : (
        <AppText style={styles.body} maxFontSizeMultiplier={MAX_FONT_SCALE}>
          {content.text}
        </AppText>
      )}
    </View>
  );
}

function Fact({ fact, index, first }: { fact: PaintingFact; index: number; first: boolean }) {
  return (
    <>
      {first ? null : <View style={styles.rule} />}
      <View style={styles.fact}>
        <AppText style={[styles.heading, { color: factColor(index) }]} accessibilityRole="header" maxFontSizeMultiplier={MAX_FONT_SCALE}>
          {fact.heading}
        </AppText>
        <AppText style={styles.body} maxFontSizeMultiplier={MAX_FONT_SCALE}>
          {fact.body}
        </AppText>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  close: { width: TOP_BUTTON, height: TOP_BUTTON, alignItems: "center", justifyContent: "center" },
  frame: {
    alignSelf: "center",
    padding: FRAME_MAT,
    borderWidth: FRAME_GOLD,
    borderRadius: 9,
    borderColor: paintingScreenColors.frame,
    backgroundColor: paintingScreenColors.frameMat,
    shadowColor: paintingScreenColors.frameShadow,
    shadowOpacity: 0.4,
    shadowOffset: { width: 0, height: 6 },
    shadowRadius: 8,
    elevation: 6,
  },
  canvas: { borderRadius: 2, overflow: "hidden", backgroundColor: "#2A2320" },
  museum: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: spacing.sm, paddingHorizontal: spacing.lg },
  museumText: { flexShrink: 1, fontFamily: playFonts.bodyBold, fontSize: 17, lineHeight: 23, textAlign: "center" },
  card: {
    alignSelf: "stretch",
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.lg,
    borderRadius: radius.xl,
    borderWidth: 1.5,
    borderColor: colors.border,
    borderBottomWidth: 5,
    borderBottomColor: colors.cardEdge,
    backgroundColor: colors.surface,
  },
  fact: { gap: 2, paddingVertical: spacing.sm },
  rule: { height: StyleSheet.hairlineWidth * 2, backgroundColor: colors.border, marginVertical: spacing.xs },
  heading: { fontFamily: playFonts.heading, fontSize: 21, lineHeight: 26 },
  body: { fontFamily: playFonts.body, fontSize: 16, lineHeight: 22, color: colors.text },
});
