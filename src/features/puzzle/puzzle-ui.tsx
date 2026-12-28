import type { ReactNode } from "react";
import { ActivityIndicator, StyleSheet, View } from "react-native";
import Svg, { Path } from "react-native-svg";

import { AppText } from "@/components/app-text";
import { Chunky } from "@/components/chunky";
import { HeadingGlyphs } from "@/components/heading-glyphs";
import { withButtonSound } from "@/features/sound/button-sound";
import { playFonts, puzzleColors } from "@/theme";

// The puzzle screen's controls (specs/014-puzzle-screen), on the map's dark wall.

// The buttons' heights are fixed, so their text may only grow so much.
const MAX_FONT_SCALE = 1.3;

type PuzzleButtonProps = {
  title: string;
  /** A small line under the title: what the press costs. */
  note?: string;
  onPress: () => void;
  icon?: ReactNode;
  disabled?: boolean;
  loading?: boolean;
  accessibilityLabel?: string;
  /** The button's click; off for the hint, which has its own sound. */
  pressSound?: boolean;
};

/** The yellow button on an orange edge: Hint, Continue, Try again. Grey when disabled. */
export function PuzzleButton({ title, note, onPress, icon, disabled, loading, accessibilityLabel, pressSound }: PuzzleButtonProps) {
  const inactive = disabled || loading;
  return (
    <Chunky
      color={disabled ? puzzleColors.disabled : puzzleColors.hint}
      edgeColor={disabled ? puzzleColors.disabledEdge : puzzleColors.hintEdge}
      depth={7}
      radius={26}
      disabled={inactive}
      onPress={onPress}
      pressSound={pressSound}
      accessibilityLabel={accessibilityLabel ?? (note ? `${title}, ${note}` : title)}
      accessibilityState={{ disabled: !!inactive, busy: !!loading }}
      faceStyle={styles.buttonFace}
    >
      {loading ? (
        <ActivityIndicator color={puzzleColors.hintText} />
      ) : (
        <View style={styles.buttonContent}>
          {icon}
          <View>
            <AppText
              style={[styles.buttonText, note ? styles.buttonTextNoted : null, disabled && styles.buttonTextDisabled]}
              numberOfLines={1}
              maxFontSizeMultiplier={MAX_FONT_SCALE}
            >
              <HeadingGlyphs>{title}</HeadingGlyphs>
            </AppText>
            {note ? (
              <AppText style={[styles.note, disabled && styles.buttonTextDisabled]} numberOfLines={1} maxFontSizeMultiplier={MAX_FONT_SCALE}>
                {note}
              </AppText>
            ) : null}
          </View>
        </View>
      )}
    </Chunky>
  );
}

/** A four-pointed star beside the hint button. */
export function Sparkle({ size = 18 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" pointerEvents="none">
      <Path d="M12 1C12.9 7.6 16.4 11.1 23 12C16.4 12.9 12.9 16.4 12 23C11.1 16.4 7.6 12.9 1 12C7.6 11.1 11.1 7.6 12 1Z" fill={puzzleColors.sparkle} />
    </Svg>
  );
}

const styles = StyleSheet.create({
  buttonFace: { minHeight: 62, paddingHorizontal: 28, alignItems: "center", justifyContent: "center" },
  buttonContent: { flexDirection: "row", alignItems: "center", gap: 10 },
  buttonText: { fontFamily: playFonts.heading, fontSize: 24, lineHeight: 30, color: puzzleColors.hintText },
  // Two lines in the same height: the button does not grow when the note goes.
  buttonTextNoted: { fontSize: 22, lineHeight: 26, textAlign: "center" },
  note: { fontFamily: playFonts.bodyBold, fontSize: 14, lineHeight: 18, color: puzzleColors.hintText, textAlign: "center" },
  buttonTextDisabled: { color: puzzleColors.disabledText },
});
