import { SymbolView } from "expo-symbols";
import { useTranslation } from "react-i18next";
import { Pressable, StyleSheet, View } from "react-native";
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";

import type { SectionBonus } from "@/api/types";
import { BonusArt } from "@/features/bonus/bonus-art";
import { BONUS_SIZE } from "@/features/map/map-rows";
import { StepPulse } from "@/features/map/step-pulse";
import { withButtonSound } from "@/features/sound/button-sound";
import { bonusColors, darkMapColors } from "@/theme";

const TICK = 22;

/**
 * A bonus beside the route (specs/034-bonus-games), in a box of BONUS_SIZE: a chest or a wheel. Grey while
 * locked (and offline, whatever its state), glowing while it waits to be played (StepPulse, still with
 * Reduce Motion on), with a green tick once won.
 */
export function BonusNode({ bonus, online, onPress }: { bonus: SectionBonus; online: boolean; onPress: () => void }) {
  const { t } = useTranslation();
  const look = online ? bonus.status : "locked";
  const pressed = useSharedValue(0);
  const sink = useAnimatedStyle(() => ({ transform: [{ scale: 1 - 0.07 * pressed.value }] }));

  return (
    <Pressable
      testID={`bonus-${bonus.kind}`}
      onPress={withButtonSound(onPress)}
      onPressIn={() => pressed.set(withTiming(1, { duration: 80 }))}
      onPressOut={() => pressed.set(withTiming(0, { duration: 80 }))}
      accessibilityRole="button"
      accessibilityLabel={`${t(`bonus.${bonus.kind}`)}, ${t(`bonus.states.${look}`)}`}
      accessibilityState={{ disabled: look === "locked" }}
      style={styles.box}
    >
      {look === "open" ? <StepPulse size={BONUS_SIZE} color={bonusColors.glow} /> : null}
      <Animated.View style={sink}>
        <BonusArt kind={bonus.kind} look={look} size={BONUS_SIZE} />
      </Animated.View>
      {look === "won" ? (
        <View style={styles.tick}>
          <SymbolView name={{ ios: "checkmark", android: "check" }} size={12} weight="heavy" tintColor="#FFFFFF" />
        </View>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  box: { width: BONUS_SIZE, height: BONUS_SIZE },
  tick: {
    position: "absolute",
    right: -5,
    bottom: -4,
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
