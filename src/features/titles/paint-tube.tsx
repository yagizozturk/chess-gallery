import { type ReactNode, useEffect, useMemo } from "react";
import { StyleSheet, View } from "react-native";
import Animated, { cancelAnimation, Easing, type SharedValue, useAnimatedProps, useAnimatedStyle, useSharedValue, withRepeat, withTiming } from "react-native-reanimated";
import Svg, { ClipPath, Defs, Ellipse, G, LinearGradient, Path, RadialGradient, Stop } from "react-native-svg";

import { paintPath, tubeShape } from "@/features/titles/tube-path";
import { tubeColors } from "@/theme";

const AnimatedPath = Animated.createAnimatedComponent(Path);

/** The surface at rest, and how much higher it swells when stirred. */
const WAVE = 2;
const STIR = 4;
const WAVE_MS = 2400;
/** The frame's thicker lower edge. */
export const EDGE = 5;

type PaintTubeProps = {
  height: number;
  /** 0: the level's threshold, 1: the next one's. */
  fill: SharedValue<number>;
  /** 0 to 1: the light of a level passed. */
  shine: SharedValue<number>;
  /** 0 to 1: the paint swells. */
  stir: SharedValue<number>;
  /** 0 to 1: the frame turns gold (a masterpiece). */
  gold: SharedValue<number>;
  /** Reduce Motion: the surface does not move. */
  still: boolean;
  /** In the bowl: the number. */
  children?: ReactNode;
};

/** The upright paint tube of the result screen: a cream frame, a dark inside, violet paint with a soft wave. */
export function PaintTube({ height, fill, shine, stir, gold, still, children }: PaintTubeProps) {
  const shape = useMemo(() => tubeShape(height), [height]);
  const phase = useSharedValue(0);
  useEffect(() => {
    if (still) return;
    phase.value = withRepeat(withTiming(Math.PI * 2, { duration: WAVE_MS, easing: Easing.linear }), -1);
    return () => cancelAnimation(phase);
  }, [phase, still]);

  const front = useAnimatedProps(() => ({ d: paintPath(shape, fill.value, phase.value, WAVE + STIR * stir.value) }));
  // A lighter film behind, half a wave away.
  const back = useAnimatedProps(() => ({ d: paintPath(shape, fill.value, phase.value + Math.PI, WAVE + STIR * stir.value) }));
  const gilt = useAnimatedProps(() => ({ opacity: gold.value }));
  const light = useAnimatedStyle(() => ({ opacity: shine.value }));

  const { width, bowlX, bowlY, bowlRadius, innerWidth } = shape;
  const gleamX = bowlX - innerWidth / 2 + 6;
  const halo = { width: width * 2.6, height: height * 1.3 };
  const bowl = bowlRadius * 2;

  return (
    <View style={{ width, height: height + EDGE }}>
      <Animated.View pointerEvents="none" style={[styles.halo, light, { width: halo.width, height: halo.height, left: (width - halo.width) / 2, top: (height - halo.height) / 2 }]}>
        <Svg width={halo.width} height={halo.height}>
          <Defs>
            <RadialGradient id="tubeHalo" cx="50%" cy="50%" rx="50%" ry="50%">
              <Stop offset="0" stopColor={tubeColors.halo} stopOpacity={0.75} />
              <Stop offset="1" stopColor={tubeColors.halo} stopOpacity={0} />
            </RadialGradient>
          </Defs>
          <Ellipse cx={halo.width / 2} cy={halo.height / 2} rx={halo.width / 2} ry={halo.height / 2} fill="url(#tubeHalo)" />
        </Svg>
      </Animated.View>
      <Svg width={width} height={height + EDGE}>
        <Defs>
          <ClipPath id="tubeInside">
            <Path d={shape.inner} />
          </ClipPath>
          <LinearGradient id="tubePaint" x1="0" y1="0" x2="0" y2={height} gradientUnits="userSpaceOnUse">
            <Stop offset="0" stopColor={tubeColors.paintTop} />
            <Stop offset="1" stopColor={tubeColors.paintBottom} />
          </LinearGradient>
        </Defs>
        <Path d={shape.outer} y={EDGE} fill={tubeColors.frameEdge} />
        <Path d={shape.outer} fill={tubeColors.frame} />
        <AnimatedPath animatedProps={gilt} d={shape.outer} y={EDGE} fill={tubeColors.goldEdge} />
        <AnimatedPath animatedProps={gilt} d={shape.outer} fill={tubeColors.gold} />
        <Path d={shape.inner} fill={tubeColors.empty} />
        <G clipPath="url(#tubeInside)">
          <AnimatedPath animatedProps={back} fill={tubeColors.film} />
          <AnimatedPath animatedProps={front} fill="url(#tubePaint)" />
        </G>
        {/* The glass: a gleam down the stem and one on the bowl. */}
        <Path d={`M${gleamX} ${innerWidth / 2 + 8}V${innerWidth / 2 + 34}`} stroke={tubeColors.gleam} strokeWidth={5} strokeLinecap="round" />
        <Path
          d={`M${bowlX - bowlRadius * 0.62} ${bowlY - bowlRadius * 0.12}A${bowlRadius * 0.64} ${bowlRadius * 0.64} 0 0 1 ${bowlX - bowlRadius * 0.36} ${bowlY - bowlRadius * 0.52}`}
          stroke={tubeColors.gleam}
          strokeWidth={5}
          strokeLinecap="round"
          fill="none"
        />
      </Svg>
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, light]}>
        <Svg width={width} height={height}>
          <Path d={shape.inner} fill={tubeColors.shine} />
        </Svg>
      </Animated.View>
      <View pointerEvents="none" style={[styles.bowl, { width: bowl, height: bowl, top: bowlY - bowlRadius, left: 0 }]}>
        {children}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  halo: { position: "absolute" },
  bowl: { position: "absolute", alignItems: "center", justifyContent: "center", paddingHorizontal: 9 },
});
