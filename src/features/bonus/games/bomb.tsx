import * as Haptics from "expo-haptics";
import { type ReactNode, useEffect } from "react";
import { StyleSheet, View } from "react-native";
import Animated, {
  Easing,
  interpolate,
  type SharedValue,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withSequence,
  withTiming,
  ZoomIn,
} from "react-native-reanimated";

import { BombArt } from "@/features/bonus/bonus-art";
import { BLAST_MS, blastDelay } from "@/features/bonus/games/blast";
import { bonusColors } from "@/theme";

// The bombs of Check bombs (specs/036-bonus-games), and the end of the game, when they go off one after
// the other (blast.ts has the timing): each swells, bursts into a flash, a ring and sparks, and leaves
// its square scorched. With Reduce Motion on they only turn into the scorch marks.

const SPARKS = 10;
/** Where in the blast the bomb is gone and the burst starts. */
const BURST_AT = 0.2;

type BombProps = { size: number; /** Its place in the row of explosions; null while the game goes on. */ blast: number | null };

export function Bomb({ size, blast }: BombProps) {
  const still = useReducedMotion();
  const progress = useSharedValue(0);
  const going = blast !== null;

  useEffect(() => {
    if (blast === null) return;
    const delay = still ? 0 : blastDelay(blast);
    progress.set(withDelay(delay, withTiming(1, { duration: still ? 0 : BLAST_MS, easing: Easing.linear })));
    const timer = setTimeout(
      () => void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy).catch(() => undefined),
      delay + (still ? 0 : BLAST_MS * BURST_AT * 0.5),
    );
    return () => clearTimeout(timer);
  }, [blast, progress, still]);

  const bomb = useAnimatedStyle(() => ({
    opacity: progress.value < BURST_AT ? 1 : 0,
    transform: [{ scale: interpolate(progress.value, [0, BURST_AT], [1, 1.35], "clamp") }],
  }));
  const flash = useAnimatedStyle(() => ({
    opacity: interpolate(progress.value, [BURST_AT - 0.01, BURST_AT, 0.45, 0.8], [0, 1, 0.95, 0], "clamp"),
    transform: [{ scale: interpolate(progress.value, [BURST_AT, 0.4, 0.8], [0.5, 1.6, 1.85], "clamp") }],
  }));
  const ring = useAnimatedStyle(() => ({
    opacity: interpolate(progress.value, [BURST_AT - 0.01, BURST_AT, 1], [0, 0.9, 0], "clamp"),
    transform: [{ scale: interpolate(progress.value, [BURST_AT, 0.5, 1], [0.5, 2, 2.6], "clamp") }],
  }));
  const scorch = useAnimatedStyle(() => ({ opacity: interpolate(progress.value, [0.4, 0.7], [0, 0.42], "clamp") }));

  const disc = { width: size, height: size, borderRadius: size / 2 };
  return (
    <Animated.View entering={ZoomIn.duration(160)} style={[styles.box, { width: size, height: size }]}>
      {going ? (
        <>
          <Animated.View style={[styles.layer, disc, styles.scorch, scorch]} />
          <Animated.View style={[styles.layer, disc, styles.ring, ring]} />
          <Animated.View style={[styles.layer, disc, styles.flash, flash]}>
            <View style={[styles.core, { width: size * 0.55, height: size * 0.55, borderRadius: size * 0.275 }]} />
          </Animated.View>
          {Array.from({ length: SPARKS }, (_, i) => (
            <Spark key={i} progress={progress} angle={(i / SPARKS) * 2 * Math.PI + 0.3} reach={size * (i % 2 ? 1.7 : 1.25)} size={size} />
          ))}
        </>
      ) : null}
      <Animated.View style={bomb}>
        <BombArt size={size} />
      </Animated.View>
    </Animated.View>
  );
}

function Spark({ progress, angle, reach, size }: { progress: SharedValue<number>; angle: number; reach: number; size: number }) {
  const width = size * 0.18;
  const style = useAnimatedStyle(() => {
    const out = interpolate(progress.value, [BURST_AT, 0.5, 1], [0.2, 0.85, 1.1], "clamp") * reach;
    return {
      opacity: interpolate(progress.value, [BURST_AT - 0.01, BURST_AT, 0.7, 1], [0, 1, 1, 0], "clamp"),
      transform: [{ translateX: Math.cos(angle) * out }, { translateY: Math.sin(angle) * out }],
    };
  });
  return <Animated.View style={[styles.layer, styles.spark, { left: (size - width) / 2, top: (size - width) / 2, width, height: width, borderRadius: width / 2 }, style]} />;
}

/** Shakes the board while the bombs go off. */
export function BlastShake({ blasts, children }: { /** How many bombs go off; 0: none, or not yet. */ blasts: number; children: ReactNode }) {
  const still = useReducedMotion();
  const x = useSharedValue(0);
  useEffect(() => {
    if (blasts === 0 || still) return;
    const kicks = Array.from({ length: blasts }, (_, i) => {
      const wait = i === 0 ? blastDelay(0) + BLAST_MS * BURST_AT * 0.5 : blastDelay(i) - blastDelay(i - 1) - 100;
      const side = i % 2 ? -1 : 1;
      return [
        withDelay(Math.max(0, wait), withTiming(5 * side, { duration: 40 })),
        withTiming(-3 * side, { duration: 35 }),
        withTiming(0, { duration: 25 }),
      ];
    }).flat();
    x.set(withSequence(...kicks));
  }, [blasts, still, x]);
  const style = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }));
  return <Animated.View style={style}>{children}</Animated.View>;
}

const styles = StyleSheet.create({
  box: { alignItems: "center", justifyContent: "center" },
  layer: { position: "absolute" },
  scorch: { backgroundColor: bonusColors.bomb },
  ring: { borderWidth: 4, borderColor: bonusColors.blastEdge },
  flash: { alignItems: "center", justifyContent: "center", backgroundColor: bonusColors.blast },
  core: { backgroundColor: bonusColors.blastCore },
  spark: { backgroundColor: bonusColors.fuse },
});
