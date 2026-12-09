import type { ReactNode } from "react";
import { StyleSheet, View, type ViewStyle } from "react-native";

import { colors, radius } from "@/theme";

/** A picture frame: gold outer edge, dark inner fillet, cream mat. */
export function GildedFrame({ children, style }: { children: ReactNode; style?: ViewStyle }) {
  return (
    <View style={[styles.outer, style]}>
      <View style={styles.fillet}>
        <View style={styles.mat}>{children}</View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  outer: {
    padding: 6,
    borderRadius: radius.sm,
    backgroundColor: colors.gold,
    borderWidth: 1,
    borderColor: colors.goldDark,
    shadowColor: colors.navy,
    shadowOpacity: 0.18,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
  },
  fillet: { padding: 2, backgroundColor: colors.goldDark },
  mat: { backgroundColor: colors.surface, padding: 16 },
});
