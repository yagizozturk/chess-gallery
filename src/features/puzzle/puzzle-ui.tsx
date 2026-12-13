import { SymbolView } from "expo-symbols";
import type { ReactNode } from "react";
import { ActivityIndicator, StyleSheet, View } from "react-native";
import Svg, { Path } from "react-native-svg";

import { AppText } from "@/components/app-text";
import { Chunky } from "@/features/onboarding/ui/chunky";
import { playFonts, puzzleColors } from "@/theme";

// The puzzle screen's controls (specs/014-puzzle-screen), on the map's dark wall.

const BACK = 52;
// The buttons' heights are fixed, so their text may only grow so much.
const MAX_FONT_SCALE = 1.3;

type PuzzleButtonProps = {
  title: string;
  onPress: () => void;
  icon?: ReactNode;
  disabled?: boolean;
  loading?: boolean;
  accessibilityLabel?: string;
};

/** The yellow button on an orange edge: Hint, Continue, Try again. Grey when disabled. */
export function PuzzleButton({ title, onPress, icon, disabled, loading, accessibilityLabel }: PuzzleButtonProps) {
  const inactive = disabled || loading;
  return (
    <Chunky
      color={disabled ? puzzleColors.disabled : puzzleColors.hint}
      edgeColor={disabled ? puzzleColors.disabledEdge : puzzleColors.hintEdge}
      depth={7}
      radius={26}
      disabled={inactive}
      onPress={onPress}
      accessibilityLabel={accessibilityLabel ?? title}
      accessibilityState={{ disabled: !!inactive, busy: !!loading }}
      faceStyle={styles.buttonFace}
    >
      {loading ? (
        <ActivityIndicator color={puzzleColors.hintText} />
      ) : (
        <View style={styles.buttonContent}>
          {icon}
          <AppText style={[styles.buttonText, disabled && styles.buttonTextDisabled]} numberOfLines={1} maxFontSizeMultiplier={MAX_FONT_SCALE}>
            {title}
          </AppText>
        </View>
      )}
    </Chunky>
  );
}

/** The round purple back button at the top left. */
export function BackButton({ onPress, accessibilityLabel }: { onPress: () => void; accessibilityLabel: string }) {
  return (
    <Chunky
      color={puzzleColors.button}
      edgeColor={puzzleColors.buttonEdge}
      depth={4}
      radius={BACK / 2}
      onPress={onPress}
      accessibilityLabel={accessibilityLabel}
      hitSlop={6}
      faceStyle={styles.backFace}
    >
      <SymbolView name={{ ios: "chevron.left", android: "arrow_back_ios_new" }} size={22} weight="heavy" tintColor={puzzleColors.text} />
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
  buttonTextDisabled: { color: puzzleColors.disabledText },
  backFace: { width: BACK, height: BACK, alignItems: "center", justifyContent: "center" },
});
