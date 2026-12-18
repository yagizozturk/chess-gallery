import type { ReactNode } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { type Edge, SafeAreaView } from "react-native-safe-area-context";

import { colors, spacing } from "@/theme";

type ScreenProps = {
  children: ReactNode;
  /** Pinned to the top, outside the scroll view (ScreenHeader). */
  header?: ReactNode;
  /** Pinned to the bottom, outside the scroll view (e.g. the main button). */
  footer?: ReactNode;
  scroll?: boolean;
  edges?: Edge[];
};

/** A screen on the map's dark wall. */
export function Screen({ children, header, footer, scroll = false, edges = ["top", "bottom"] }: ScreenProps) {
  const body = scroll ? (
    // iOS: the keyboard insets the scroll view and the focused field is scrolled above it (the profile's username).
    <ScrollView
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
      automaticallyAdjustKeyboardInsets
      keyboardDismissMode="interactive"
    >
      {children}
    </ScrollView>
  ) : (
    <View style={[styles.content, styles.fill]}>{children}</View>
  );

  return (
    <SafeAreaView style={styles.root} edges={edges}>
      {header}
      {body}
      {footer ? <View style={styles.footer}>{footer}</View> : null}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  fill: { flex: 1 },
  content: { paddingHorizontal: spacing.xl, paddingVertical: spacing.xl, gap: spacing.lg },
  footer: { paddingHorizontal: spacing.xl, paddingBottom: spacing.lg, paddingTop: spacing.sm, gap: spacing.sm },
});
