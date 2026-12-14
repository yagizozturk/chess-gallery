import { StyleSheet, Text } from "react-native";

import { playFonts, puzzleColors } from "@/theme";

// The chunky text of the board effects ("x3", "MATERIAL +9", "!"): Lilita One with a dark edge under it,
// so it reads over light and dark squares alike. Sized by the board, so the system's text size does not
// scale it (it would no longer fit its square).

type EffectTextProps = {
  text: string;
  size: number;
  color: string;
  /** The dark edge under the letters; null for none (text on a pill of its own). */
  edge?: string | null;
};

export function EffectText({ text, size, color, edge = puzzleColors.effectOutline }: EffectTextProps) {
  const depth = Math.max(2, Math.round(size * 0.1));
  return (
    <Text
      allowFontScaling={false}
      numberOfLines={1}
      style={[
        styles.text,
        {
          fontSize: size,
          lineHeight: Math.round(size * 1.2),
          color,
        },
        edge ? { textShadowColor: edge, textShadowOffset: { width: 0, height: depth }, textShadowRadius: Math.max(1, size * 0.08) } : null,
      ]}
    >
      {text}
    </Text>
  );
}

const styles = StyleSheet.create({
  text: { fontFamily: playFonts.heading, textAlign: "center", includeFontPadding: false },
});
