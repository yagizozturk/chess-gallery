import { SymbolView } from "expo-symbols";
import { StyleSheet } from "react-native";

import { Chunky } from "@/components/chunky";
import { colors } from "@/theme";

const SIZE = 52;

/** The round violet back button at the top left (the puzzle screen, settings, licences). */
export function BackButton({ onPress, accessibilityLabel }: { onPress: () => void; accessibilityLabel: string }) {
  return (
    <Chunky
      color={colors.violet}
      edgeColor={colors.violetEdge}
      depth={4}
      radius={SIZE / 2}
      onPress={onPress}
      accessibilityLabel={accessibilityLabel}
      hitSlop={6}
      faceStyle={styles.face}
    >
      <SymbolView name={{ ios: "chevron.left", android: "arrow_back_ios_new" }} size={22} weight="heavy" tintColor={colors.text} />
    </Chunky>
  );
}

const styles = StyleSheet.create({
  face: { width: SIZE, height: SIZE, alignItems: "center", justifyContent: "center" },
});
