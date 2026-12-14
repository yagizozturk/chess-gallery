import { createContext, type ReactNode, useCallback, useContext, useMemo, useRef, useState } from "react";
import { StyleSheet, View } from "react-native";
import Animated, { FadeInUp, FadeOutUp, LinearTransition } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { AppText } from "@/components/app-text";
import { colors, radius, spacing } from "@/theme";

export type ToastTone = "info" | "gold" | "success";
export type Toast = { title: string; message?: string; tone?: ToastTone };

type ToastContextValue = { show: (toast: Toast) => void };

const ToastContext = createContext<ToastContextValue | null>(null);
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
      {children}
      <View pointerEvents="none" style={[styles.host, { top: insets.top + spacing.sm }]}>
        {toasts.map((toast) => (
          <Animated.View
            key={toast.id}
            entering={FadeInUp.springify().damping(16)}
            exiting={FadeOutUp.duration(250)}
            layout={LinearTransition}
            style={[styles.toast, toneStyles[toast.tone ?? "info"]]}
            accessibilityLiveRegion="polite"
          >
            <AppText variant="button" style={[styles.title, toast.tone === "gold" && styles.onYellow]}>
              {toast.title}
            </AppText>
            {toast.message ? (
              <AppText variant="caption" style={[styles.message, toast.tone === "gold" && styles.onYellow]}>
                {toast.message}
              </AppText>
            ) : null}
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

const styles = StyleSheet.create({
  host: { position: "absolute", left: spacing.lg, right: spacing.lg, gap: spacing.sm, alignItems: "center" },
  toast: {
    minWidth: "70%",
    maxWidth: "100%",
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderRadius: radius.xl,
    borderWidth: 1.5,
    borderBottomWidth: 5,
    alignItems: "center",
    shadowColor: "#000000",
    shadowOpacity: 0.35,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
  },
  title: { color: colors.text, textAlign: "center" },
  message: { color: colors.accent, textAlign: "center" },
  onYellow: { color: colors.onYellow },
});

// The map's dark card for news, the yellow button's colours for coins, a green edge for success.
const toneStyles = StyleSheet.create({
  info: { backgroundColor: colors.surface, borderColor: colors.border, borderBottomColor: colors.cardEdge },
  gold: { backgroundColor: colors.yellow, borderColor: colors.yellow, borderBottomColor: colors.yellowEdge },
  success: { backgroundColor: colors.surface, borderColor: colors.success, borderBottomColor: colors.success },
});
