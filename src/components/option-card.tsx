import { Pressable, StyleSheet, View } from "react-native";

import { AppText } from "@/components/app-text";
import { colors, radius, spacing } from "@/theme";

type OptionCardProps = {
  title: string;
  description: string;
  selected: boolean;
  onPress: () => void;
};

export function OptionCard({ title, description, selected, onPress }: OptionCardProps) {
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={({ pressed }) => [styles.card, selected && styles.selected, pressed && styles.pressed]}
    >
      <View style={[styles.radio, selected && styles.radioSelected]}>
        {selected ? <View style={styles.radioDot} /> : null}
      </View>
      <View style={styles.text}>
        <AppText variant="title" style={styles.title}>
          {title}
        </AppText>
        <AppText variant="caption">{description}</AppText>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.lg,
    padding: spacing.lg,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  selected: { borderColor: colors.gold, borderWidth: 2, backgroundColor: "#FFFDF7" },
  pressed: { opacity: 0.9 },
  radio: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 1.5,
    borderColor: colors.border,
    alignItems: "center",
    justifyContent: "center",
  },
  radioSelected: { borderColor: colors.gold },
  radioDot: { width: 12, height: 12, borderRadius: 6, backgroundColor: colors.gold },
  text: { flex: 1, gap: 2 },
  title: { fontSize: 22, lineHeight: 26 },
});
