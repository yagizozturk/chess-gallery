import {
  Fit,
  RiveView,
  useRiveBoolean,
  useRiveFile,
  useRiveTrigger,
  useViewModelInstance,
} from "@rive-app/react-native";
import { useEffect, useRef, useState } from "react";
import { AppState, StyleSheet, View } from "react-native";
import { useReducedMotion } from "react-native-reanimated";

// =================================================================================================
// How the app plays the Scream (assets/rive/scream.riv, made in rive/scream). An example: no screen
// uses it yet. The file runs itself: it idles at random, starts its 7 s story every 12 to 20 s and
// answers a touch on the painting or the board with the 2.8 s "please save me" reaction. All the
// app does is tell it when it may move (`isActive`) and stop drawing it when nobody can see it
// (`paused`). It is driven through its view model, the way Lisa is (src/features/splash/lisa.tsx).
// =================================================================================================

const SCREAM_FILE = require("../../../assets/rive/scream.riv") as number;

/** The file takes 300 ms to come back to the pose at rest once `isActive` is false. */
const SETTLE_MS = 350;

/**
 * Coming into view, each Scream waits its own random time before it starts to move, so two
 * characters on one screen do not start their counts together. The file's own count to the first
 * story (12 to 20 s) starts after this.
 */
const WAKE_JITTER_MS = 2000;

type ScreamProps = {
  /** Width and height in points: the artboard is square (1254 × 1254). */
  size: number;
  /** It is on screen. The map knows; false stops it and, a moment later, stops drawing it. */
  visible: boolean;
  /** The blue ground line under the painting and the board: off unless asked for, like the file's own default. */
  ground?: boolean;
  /** Give it a new number to play the tap reaction from the app (a touch on the painting needs none). */
  tapKey?: number;
  /** The 7 s story has just started, by itself or not. */
  onStory?: () => void;
  /** The tap reaction has just started. */
  onTapReaction?: () => void;
  /** The king has just hit the board in the tap reaction: the moment for a haptic. */
  onScream?: () => void;
};

export function Scream({
  size,
  visible,
  ground = false,
  tapKey = 0,
  onStory,
  onTapReaction,
  onScream,
}: ScreamProps) {
  const still = useReducedMotion();
  const inFront = useAppInFront();
  /** It may move: on screen, the app in front, Reduce Motion off. */
  const awake = visible && inFront && !still;

  const { riveFile } = useRiveFile(SCREAM_FILE);
  const { instance } = useViewModelInstance(riveFile, { async: true });
  const { value: isActive, setValue: setActive } = useRiveBoolean("isActive", instance);
  const { value: showGround, setValue: setGround } = useRiveBoolean("showGround", instance);
  const tap = useRiveTrigger("onTap", instance).trigger;
  // The file fires these when the performance really starts.
  useRiveTrigger("storyStarted", instance, { onTrigger: onStory });
  useRiveTrigger("tapStarted", instance, { onTrigger: onTapReaction });
  useRiveTrigger("screamStarted", instance, { onTrigger: onScream });

  /** The values are undefined until the instance is there. */
  const ready = isActive !== undefined;
  const [paused, setPaused] = useState(false);
  // The setter changes with every value it sets: an effect keyed on it would run again on its own
  // `setActive(false)` and never let the file's count to its story finish.
  const setActiveRef = useRef(setActive);
  setActiveRef.current = setActive;

  // Asleep: `isActive` false brings it back to the pose at rest and stops the file's own count to
  // the next story; once it is there the view stops drawing. Awake: the view draws again and, after
  // this Scream's own random wait, `isActive` true starts the idle and a fresh count of 12 to 20 s,
  // so it never opens with the story. No timer outlives the effect.
  useEffect(() => {
    if (!ready) return;
    const setActive = (on: boolean) => setActiveRef.current(on);
    setActive(false);
    if (!awake) {
      const timer = setTimeout(() => setPaused(true), SETTLE_MS);
      return () => clearTimeout(timer);
    }
    setPaused(false);
    const timer = setTimeout(() => setActive(true), SETTLE_MS + Math.random() * WAKE_JITTER_MS);
    return () => clearTimeout(timer);
  }, [ready, awake]);

  useEffect(() => {
    if (showGround !== undefined && showGround !== ground) setGround(ground);
  }, [ground, showGround, setGround]);

  // The file ignores a tap while the reaction plays, and while `isActive` is false.
  useEffect(() => {
    if (instance && tapKey > 0) tap();
  }, [instance, tapKey, tap]);

  return (
    <View style={{ width: size, height: size }} accessible={false} importantForAccessibility="no-hide-descendants">
      {/* Drawn once its own instance is there, so the view binds it from the start. */}
      {riveFile && instance ? (
        <RiveView
          file={riveFile}
          dataBind={instance}
          autoPlay
          paused={paused}
          // The king's fall and the frame's shake are fast: sixty frames a second, the file's own rate.
          fit={Fit.Contain}
          style={StyleSheet.absoluteFill}
          onError={(error) => {
            if (__DEV__) console.warn("Scream:", error.message);
          }}
        />
      ) : null}
    </View>
  );
}

/** False while the app is in the background or on its way there. */
function useAppInFront(): boolean {
  const [inFront, setInFront] = useState(AppState.currentState === "active");
  useEffect(() => {
    const subscription = AppState.addEventListener("change", (state) => setInFront(state === "active"));
    return () => subscription.remove();
  }, []);
  return inFront;
}
