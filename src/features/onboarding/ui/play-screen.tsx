import type { ReactNode } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { playColors } from "@/theme";

type PlayScreenProps = {
  children: ReactNode;
  /** Pinned to the bottom, outside the scroll view: the main button. */
  footer?: ReactNode;
};

/** The dark wall of an onboarding screen; the content is centred when it fits and scrolls when not. */
export function PlayScreen({ children, footer }: PlayScreenProps) {
  return (
    <SafeAreaView style={styles.root} edges={["top", "bottom"]}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        {children}
      </ScrollView>
      {footer ? <View style={styles.footer}>{footer}</View> : null}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: playColors.wall },
  content: { flexGrow: 1, justifyContent: "center", paddingHorizontal: 22, paddingVertical: 24, gap: 16 },
  footer: { paddingHorizontal: 22, paddingBottom: 14, paddingTop: 6, gap: 8 },
});
