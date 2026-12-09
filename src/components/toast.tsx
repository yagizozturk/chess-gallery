import { createContext, type ReactNode, useCallback, useContext, useMemo, useRef, useState } from "react";
import { StyleSheet, View } from "react-native";
import Animated, { FadeInUp, FadeOutUp, LinearTransition } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { AppText } from "@/components/app-text";
import { colors, mapColors, radius, spacing } from "@/theme";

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
            <AppText variant="button" style={[styles.title, toast.tone === "info" && styles.titleLight]}>
              {toast.title}
            </AppText>
            {toast.message ? (
              <AppText variant="caption" style={toast.tone === "info" ? styles.messageLight : styles.message}>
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
    borderRadius: radius.lg,
    borderWidth: 1.5,
    alignItems: "center",
    shadowColor: "#3B2A18",
    shadowOpacity: 0.25,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
  },
  title: { color: colors.navy, textAlign: "center" },
  titleLight: { color: colors.textOnNavy },
  message: { color: colors.navySoft, textAlign: "center" },
  messageLight: { color: colors.goldLight, textAlign: "center" },
});

const toneStyles = StyleSheet.create({
  info: { backgroundColor: colors.navy, borderColor: colors.goldDark },
  gold: { backgroundColor: mapColors.giltLight, borderColor: mapColors.giltDark },
  success: { backgroundColor: "#DCEBD5", borderColor: colors.success },
});
