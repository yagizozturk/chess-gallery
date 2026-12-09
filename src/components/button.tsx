import { ActivityIndicator, Pressable, type PressableProps, StyleSheet, View } from "react-native";

import { AppText } from "@/components/app-text";
import { colors, radius, spacing } from "@/theme";

type Variant = "primary" | "secondary" | "ghost";

type ButtonProps = Omit<PressableProps, "children" | "style"> & {
  title: string;
  variant?: Variant;
  loading?: boolean;
  icon?: React.ReactNode;
};

export function Button({ title, variant = "primary", loading = false, disabled, icon, ...props }: ButtonProps) {
  const inactive = disabled || loading;
  const textColor = variant === "primary" ? colors.textOnNavy : colors.navy;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!inactive, busy: loading }}
      disabled={inactive}
      style={({ pressed }) => [
        styles.base,
        styles[variant],
        pressed && !inactive && styles.pressed,
        inactive && styles.disabled,
      ]}
      {...props}
    >
      {loading ? (
        <ActivityIndicator color={textColor} />
      ) : (
        <View style={styles.content}>
          {icon}
          <AppText variant="button" style={{ color: textColor }}>
            {title}
          </AppText>
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    minHeight: 54,
    borderRadius: radius.md,
    paddingHorizontal: spacing.xl,
    alignItems: "center",
    justifyContent: "center",
  },
  content: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  primary: { backgroundColor: colors.navy, borderWidth: 1, borderColor: colors.goldDark },
  secondary: { backgroundColor: colors.surface, borderWidth: 1.5, borderColor: colors.gold },
  ghost: { backgroundColor: "transparent" },
  pressed: { opacity: 0.85, transform: [{ scale: 0.99 }] },
  disabled: { opacity: 0.45 },
});
