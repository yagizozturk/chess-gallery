import { useEffect, useMemo } from "react";
import { StyleSheet, View } from "react-native";
import Animated, { Easing, type SharedValue, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withTiming } from "react-native-reanimated";

import { confettiColors } from "@/theme";

const PIECES = 100;
const DURATION_MS = 2800;
/** Down is positive. Air drag keeps the paper slow: it falls at most GRAVITY / DRAG pt/s. */
const GRAVITY = 520;
const DRAG = 2.2;

type Piece = {
  vx: number;
  vy: number;
  width: number;
  height: number;
  color: string;
  spin: number;
  turn: number;
  flip: number;
  sway: number;
  phase: number;
};

function makePieces(): Piece[] {
  return Array.from({ length: PIECES }, (_, index) => {
    // A fan upward, wider than a half circle so a few pieces fly out sideways.
    const angle = -Math.PI / 2 + (Math.random() - 0.5) * Math.PI * 1.25;
    const speed = 520 + Math.random() * 640;
    const long = Math.random() < 0.6;
    return {
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      width: long ? 8 : 10,
      height: long ? 16 : 10,
      color: confettiColors[index % confettiColors.length]!,
      spin: (Math.random() - 0.5) * 720,
      turn: Math.random() * 360,
      flip: 5 + Math.random() * 7,
      sway: 6 + Math.random() * 14,
      phase: Math.random() * Math.PI * 2,
    };
  });
}

type ConfettiProps = {
  /** Where the burst starts, in the parent's coordinates. */
  x: number;
  y: number;
  delay?: number;
};

/**
 * A single burst of paper confetti over its parent (which it fills, never taking a touch): a fan of
 * pieces shoots up, slows in the air, flutters down and fades. Nothing with Reduce Motion.
 */
export function Confetti({ x, y, delay = 0 }: ConfettiProps) {
  const reduceMotion = useReducedMotion();
  const progress = useSharedValue(0);
  const pieces = useMemo(makePieces, []);

  useEffect(() => {
    if (reduceMotion) return;
    progress.value = withDelay(delay, withTiming(1, { duration: DURATION_MS, easing: Easing.linear }));
  }, [reduceMotion, delay, progress]);

  if (reduceMotion) return null;
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      {pieces.map((piece, index) => (
        <ConfettiPiece key={index} piece={piece} progress={progress} x={x} y={y} />
      ))}
    </View>
  );
}

function ConfettiPiece({ piece, progress, x, y }: { piece: Piece; progress: SharedValue<number>; x: number; y: number }) {
  const style = useAnimatedStyle(() => {
    const p = progress.value;
    if (p === 0 || p === 1) return { opacity: 0 };
    const t = (p * DURATION_MS) / 1000;
    // Linear drag: v(t) = g/k + (v0 - g/k)·e^(-kt), integrated.
    const slowed = (1 - Math.exp(-DRAG * t)) / DRAG;
    const dx = piece.vx * slowed + Math.sin(t * 3 + piece.phase) * piece.sway * Math.min(t, 1);
    const dy = (GRAVITY / DRAG) * t + (piece.vy - GRAVITY / DRAG) * slowed;
    return {
      opacity: p < 0.7 ? 1 : 1 - (p - 0.7) / 0.3,
      transform: [
        { translateX: x + dx - piece.width / 2 },
        { translateY: y + dy - piece.height / 2 },
        { rotate: `${piece.turn + piece.spin * t}deg` },
        // The paper turning over: it narrows to an edge and widens again.
        { scaleY: Math.cos(t * piece.flip + piece.phase) },
      ],
    };
  });
  return <Animated.View style={[styles.piece, { width: piece.width, height: piece.height, backgroundColor: piece.color }, style]} />;
}

const styles = StyleSheet.create({
  piece: { position: "absolute", left: 0, top: 0, borderRadius: 2 },
});
