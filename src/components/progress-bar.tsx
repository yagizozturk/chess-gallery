import { StyleSheet, View } from "react-native";

import { colors, radius } from "@/theme";

/** A yellow fill on a violet track. value: 0–1. */
export function ProgressBar({ value, height = 14 }: { value: number; height?: number }) {
  const fill = Math.max(0, Math.min(1, value));
  return (
    <View style={[styles.track, { height }]}>
      {fill > 0 ? <View style={[styles.fill, { width: `${fill * 100}%` }]} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  track: { alignSelf: "stretch", overflow: "hidden", borderRadius: radius.pill, backgroundColor: colors.violetEdge },
  fill: { height: "100%", borderRadius: radius.pill, backgroundColor: colors.yellow },
});
