import { SymbolView } from "expo-symbols";
import { useTranslation } from "react-i18next";
import { Pressable, StyleSheet, View } from "react-native";
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";

import type { SectionWheel } from "@/api/types";
import { MapWheelArt } from "@/features/bonus/bonus-art";
import { WHEEL_SIZE } from "@/features/map/map-rows";
import { StepPulse } from "@/features/map/step-pulse";
import { withButtonSound } from "@/features/sound/button-sound";
import { bonusColors, darkMapColors } from "@/theme";

const TICK = 26;

/**
 * A wheel on the route (specs/036-bonus-games): grey while locked, and offline whatever its state; glowing
 * while it waits to be played (still with Reduce Motion on); with a green tick once won.
 */
export function WheelNode({ wheel, online, onPress }: { wheel: SectionWheel; online: boolean; onPress: () => void }) {
  const { t } = useTranslation();
  const look = online ? wheel.status : "locked";
  const pressed = useSharedValue(0);
  const sink = useAnimatedStyle(() => ({ transform: [{ scale: 1 - 0.07 * pressed.value }] }));

  return (
    <Pressable
      testID={`wheel-${look}`}
      onPress={withButtonSound(onPress)}
      onPressIn={() => pressed.set(withTiming(1, { duration: 80 }))}
      onPressOut={() => pressed.set(withTiming(0, { duration: 80 }))}
      accessibilityRole="button"
      accessibilityLabel={`${t("bonus.wheel")}, ${t(`bonus.states.${look}`)}`}
      accessibilityState={{ disabled: look === "locked" }}
      style={styles.box}
    >
      {look === "open" ? <StepPulse size={WHEEL_SIZE} color={bonusColors.glow} /> : null}
      <Animated.View style={sink}>
        <MapWheelArt look={look} size={WHEEL_SIZE} />
      </Animated.View>
      {look === "won" ? (
        <View style={styles.tick}>
          <SymbolView name={{ ios: "checkmark", android: "check" }} size={14} weight="heavy" tintColor={bonusColors.icon} />
        </View>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  box: { width: WHEEL_SIZE, height: WHEEL_SIZE },
  tick: {
    position: "absolute",
    right: 0,
    bottom: 0,
    width: TICK,
    height: TICK,
    borderRadius: TICK / 2,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: bonusColors.tick,
    borderWidth: 2,
    borderColor: darkMapColors.background,
  },
});
