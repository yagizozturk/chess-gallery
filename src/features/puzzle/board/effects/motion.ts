import {
  Easing,
  type EasingFunction,
  ReduceMotion,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from "react-native-reanimated";

// =================================================================================================
// Animation helpers of the board effects. Every one passes ReduceMotion.Never, the wrappers too:
// Reanimated jumps to the end of anything left on ReduceMotion.System while the system asks for
// reduced motion (a delay is skipped, a timing ends at once). The effects only run because the
// player turned them on (specs/019-board-effects, FR-016), so they play.
// =================================================================================================

const NEVER = ReduceMotion.Never;

export const easeOut = Easing.out(Easing.cubic);
export const easeInOut = Easing.inOut(Easing.quad);
export const linear = Easing.linear;

export function to(value: number, duration: number, easing: EasingFunction = easeOut): number {
  "worklet";
  return withTiming(value, { duration, easing, reduceMotion: NEVER });
}

export function after(delay: number, animation: number): number {
  "worklet";
  return withDelay(Math.max(0, delay), animation, NEVER);
}

export function chain(...animations: number[]): number {
  "worklet";
  return withSequence(NEVER, ...animations);
}

export function loop(animation: number, count: number, reverse = false): number {
  "worklet";
  return withRepeat(animation, count, reverse, undefined, NEVER);
}

/** A 0 → 1 progress started again: back to 0 at once, then to 1 over `duration` after `delay`. */
export function replay(delay: number, duration: number, easing: EasingFunction = linear): number {
  "worklet";
  return chain(to(0, 0), after(delay, to(1, duration, easing)));
}
