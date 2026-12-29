import { useEffect, useRef, useState } from "react";
import { StyleSheet, View } from "react-native";

import { AppText } from "@/components/app-text";
import { formatCountdown } from "@/features/bonus/boost";
import { bonusColors, colors, playFonts, spacing } from "@/theme";

const TICK_MS = 100;
/** The bar turns red for the last seconds. */
const LOW_MS = 3_000;

type CountdownProps = {
  /** By this phone's clock. */
  deadline: number;
  totalMs: number;
  /** False: it stands where it is. */
  running: boolean;
  onTimeUp: () => void;
};

/** The time left, as a bar that empties and in seconds. */
export function Countdown({ deadline, totalMs, running, onTimeUp }: CountdownProps) {
  const [left, setLeft] = useState(() => Math.max(0, deadline - Date.now()));
  const timeUp = useRef(onTimeUp);
  useEffect(() => {
    timeUp.current = onTimeUp;
  });

  useEffect(() => {
    if (!running) return;
    const timer = setInterval(() => {
      const ms = Math.max(0, deadline - Date.now());
      setLeft(ms);
      if (ms > 0) return;
      clearInterval(timer);
      timeUp.current();
    }, TICK_MS);
    return () => clearInterval(timer);
  }, [deadline, running]);

  const color = left <= LOW_MS ? bonusColors.timerLow : bonusColors.timer;
  return (
    <View style={styles.row}>
      <View style={styles.track}>
        <View style={[styles.fill, { width: `${(left / totalMs) * 100}%`, backgroundColor: color }]} />
      </View>
      <AppText style={[styles.time, { color }]} accessibilityRole="timer">
        {formatCountdown(left)}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  track: { flex: 1, height: 12, borderRadius: 6, backgroundColor: colors.surfaceSunken, overflow: "hidden" },
  fill: { height: "100%", borderRadius: 6 },
  time: { minWidth: 52, textAlign: "right", fontFamily: playFonts.heading, fontSize: 24, lineHeight: 30, fontVariant: ["tabular-nums"] },
});
