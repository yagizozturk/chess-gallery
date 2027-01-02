import { createContext, type ReactNode, useCallback, useContext, useMemo, useRef, useState } from "react";
import { StyleSheet, View, type ViewStyle } from "react-native";
import Animated, { Easing, FadeInUp, FadeOutUp, LinearTransition } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { AppText } from "@/components/app-text";
import { Card } from "@/components/card";
import { colors, radius, spacing } from "@/theme";

export type ToastTone = "info" | "gold" | "success";
export type Toast = { title: string; message?: string; tone?: ToastTone };

type ToastContextValue = { show: (toast: Toast) => void };

const ToastContext = createContext<ToastContextValue | null>(null);
/** Apart from the one above, so that a toast coming or going re-renders only who asks for it. */
const ToastShownContext = createContext(false);
const DURATION_MS = 3200;
const MAX_VISIBLE = 3;

/** Short notifications at the top of the screen ("You have a new guess!", "+25 coins"). */
export function ToastProvider({ children }: { children: ReactNode }) {
  const insets = useSafeAreaInsets();
  const [toasts, setToasts] = useState<(Toast & { id: number })[]>([]);
  const nextId = useRef(0);

  const show = useCallback((toast: Toast) => {
    const id = nextId.current++;
    setToasts((current) => [...current.slice(-(MAX_VISIBLE - 1)), { ...toast, id }]);
    setTimeout(() => setToasts((current) => current.filter((t) => t.id !== id)), DURATION_MS);
  }, []);

  const value = useMemo(() => ({ show }), [show]);

  return (
    <ToastContext.Provider value={value}>
      <ToastShownContext.Provider value={toasts.length > 0}>{children}</ToastShownContext.Provider>
      <View pointerEvents="none" style={[styles.host, { top: insets.top + spacing.sm }]}>
        {toasts.map((toast) => (
          <Animated.View
            key={toast.id}
            entering={FadeInUp.duration(250).easing(Easing.out(Easing.cubic))}
            exiting={FadeOutUp.duration(250)}
            layout={LinearTransition}
            style={styles.toast}
            accessibilityLiveRegion="polite"
          >
            <Card style={[styles.face, tones[toast.tone ?? "info"].face]} edgeColor={tones[toast.tone ?? "info"].edge}>
              <AppText variant="button" style={[styles.title, toast.tone === "gold" && styles.onYellow]}>
                {toast.title}
              </AppText>
              {toast.message ? (
                <AppText variant="caption" style={[styles.message, toast.tone === "gold" && styles.onYellow]}>
                  {toast.message}
                </AppText>
              ) : null}
            </Card>
          </Animated.View>
        ))}
      </View>
    </ToastContext.Provider>
  );
}

export function useToast(): ToastContextValue {
  const value = useContext(ToastContext);
  if (!value) throw new Error("useToast must be used inside ToastProvider");
  return value;
}

/** Whether a toast is on the screen: news that can wait waits for it, so that two never cover the map's card. */
export const useToastShown = (): boolean => useContext(ToastShownContext);

const styles = StyleSheet.create({
  host: { position: "absolute", left: spacing.lg, right: spacing.lg, gap: spacing.sm, alignItems: "center" },
  toast: {
    minWidth: "70%",
    maxWidth: "100%",
    shadowColor: "#000000",
    shadowOpacity: 0.35,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
  },
  face: {
    gap: 0,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderRadius: radius.xl,
    alignItems: "center",
  },
  title: { color: colors.text, textAlign: "center" },
  message: { color: colors.accent, textAlign: "center" },
  onYellow: { color: colors.onYellow },
});

// The map's dark card for news, the yellow button's colours for coins, a green edge for success.
const tones: Record<ToastTone, { face: ViewStyle; edge: string }> = {
  info: { face: { backgroundColor: colors.surface, borderColor: colors.border }, edge: colors.cardEdge },
  gold: { face: { backgroundColor: colors.yellow, borderColor: colors.yellow }, edge: colors.yellowEdge },
  success: { face: { backgroundColor: colors.surface, borderColor: colors.success }, edge: colors.success },
};
