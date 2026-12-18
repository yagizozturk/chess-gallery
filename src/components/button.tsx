import type { ReactNode } from "react";
import { ActivityIndicator, Pressable, type PressableProps, StyleSheet, View } from "react-native";

import { AppText } from "@/components/app-text";
import { Chunky } from "@/components/chunky";
import { withButtonSound } from "@/features/sound/button-sound";
import { colors, spacing } from "@/theme";

type Variant = "primary" | "secondary" | "danger" | "ghost";

type ButtonProps = Omit<PressableProps, "children" | "style"> & {
  title: string;
  /** primary: yellow on an orange edge; secondary: violet on a deeper violet edge; danger: coral red; ghost: text only. */
  variant?: Variant;
  loading?: boolean;
  icon?: ReactNode;
};

const FACES = {
  primary: { face: colors.yellow, edge: colors.yellowEdge, text: colors.onYellow },
  secondary: { face: colors.violet, edge: colors.violetEdge, text: colors.text },
  danger: { face: colors.dangerFace, edge: colors.dangerEdge, text: colors.text },
} as const;
// The button's height is fixed, so its text may only grow so much.
const MAX_FONT_SCALE = 1.3;

/** The app's button, in the puzzle screen's style: a flat colour face on a hard edge that sinks when pressed. */
export function Button({ title, variant = "primary", loading = false, disabled, icon, onPress, ...props }: ButtonProps) {
  const inactive = !!disabled || loading;

  if (variant === "ghost") {
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ disabled: inactive, busy: loading }}
        disabled={inactive}
        style={({ pressed }) => [styles.ghost, pressed && styles.ghostPressed, inactive && styles.ghostDisabled]}
        {...props}
        onPress={withButtonSound(onPress)}
      >
        {loading ? <ActivityIndicator color={colors.accent} /> : <Label title={title} icon={icon} color={colors.accent} />}
      </Pressable>
    );
  }

  const look = FACES[variant];
  const greyed = !!disabled && !loading;
  return (
    <Chunky
      color={greyed ? colors.disabled : look.face}
      edgeColor={greyed ? colors.disabledEdge : look.edge}
      depth={6}
      radius={22}
      disabled={inactive}
      accessibilityLabel={props.accessibilityLabel ?? title}
      accessibilityState={{ disabled: inactive, busy: loading }}
      faceStyle={styles.face}
      onPress={onPress}
      {...props}
    >
      {loading ? <ActivityIndicator color={look.text} /> : <Label title={title} icon={icon} color={greyed ? colors.disabledText : look.text} />}
    </Chunky>
  );
}

function Label({ title, icon, color }: { title: string; icon?: ReactNode; color: string }) {
  return (
    <View style={styles.content}>
      {icon}
      <AppText variant="button" style={{ color }} numberOfLines={1} maxFontSizeMultiplier={MAX_FONT_SCALE}>
        {title}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  face: { minHeight: 56, paddingHorizontal: spacing.xl, alignItems: "center", justifyContent: "center" },
  content: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  ghost: { minHeight: 48, paddingHorizontal: spacing.lg, alignItems: "center", justifyContent: "center" },
  ghostPressed: { opacity: 0.7 },
  ghostDisabled: { opacity: 0.45 },
});
