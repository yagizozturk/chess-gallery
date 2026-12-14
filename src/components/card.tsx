import type { ReactNode } from "react";
import { StyleSheet, View, type ViewStyle } from "react-native";

import { colors, radius, spacing } from "@/theme";

/** A dark raised card on the wall: a faint border and a deeper bottom edge, like the tab bar and the band. */
export function Card({ children, style }: { children: ReactNode; style?: ViewStyle | ViewStyle[] }) {
  return <View style={[styles.card, style]}>{children}</View>;
}

/** The card's darker bottom edge. */
export const CARD_EDGE = 5;

const styles = StyleSheet.create({
  card: {
    gap: spacing.md,
    padding: spacing.lg,
    borderRadius: radius.xl,
    borderWidth: 1.5,
    borderColor: colors.border,
    borderBottomWidth: CARD_EDGE,
    borderBottomColor: colors.cardEdge,
    backgroundColor: colors.surface,
  },
});
