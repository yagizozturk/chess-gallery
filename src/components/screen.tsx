import { type ComponentRef, type ReactNode, type RefObject, useCallback, useEffect, useRef } from "react";
import { Keyboard, ScrollView, StyleSheet, View } from "react-native";
import { type Edge, SafeAreaView } from "react-native-safe-area-context";

import { colors, spacing } from "@/theme";

/** What `aboveKeyboard` points at. */
export type ScreenPart = ComponentRef<typeof View>;

type ScreenProps = {
  children: ReactNode;
  /** Pinned to the top, outside the scroll view (ScreenHeader). */
  header?: ReactNode;
  /** Pinned to the bottom, outside the scroll view (e.g. the main button). */
  footer?: ReactNode;
  scroll?: boolean;
  /** With scroll: the part kept whole above the keyboard while it is open (a field with its button). */
  aboveKeyboard?: RefObject<ScreenPart | null>;
  edges?: Edge[];
};

/** A screen on the map's dark wall. */
export function Screen({ children, header, footer, scroll = false, aboveKeyboard, edges = ["top", "bottom"] }: ScreenProps) {
  const list = useRef<ComponentRef<typeof ScrollView>>(null);
  const offset = useRef(0);

  // iOS scrolls only the focused field above the keyboard: the rest of its part follows.
  const reveal = useCallback(() => {
    const keyboard = Keyboard.metrics();
    if (!keyboard || !Keyboard.isVisible()) return;
    aboveKeyboard?.current?.measureInWindow((_x, y, _width, height) => {
      const hidden = y + height + spacing.lg - keyboard.screenY;
      if (hidden > 0) list.current?.scrollTo({ y: offset.current + hidden, animated: true });
    });
  }, [aboveKeyboard]);
  useEffect(() => {
    if (!aboveKeyboard) return;
    const subscription = Keyboard.addListener("keyboardDidShow", reveal);
    return () => subscription.remove();
  }, [aboveKeyboard, reveal]);

  const body = scroll ? (
    // iOS: the keyboard insets the scroll view.
    <ScrollView
      ref={list}
      onScroll={(event) => {
        offset.current = event.nativeEvent.contentOffset.y;
      }}
      scrollEventThrottle={16}
      // The part can grow while the keyboard is open (an error line).
      onContentSizeChange={reveal}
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
