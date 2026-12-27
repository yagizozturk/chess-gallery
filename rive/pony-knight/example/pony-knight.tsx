import {
  Fit,
  RiveView,
  useRiveBoolean,
  useRiveFile,
  useRiveTrigger,
  useViewModelInstance,
} from "@rive-app/react-native";
import { type Ref, useEffect, useImperativeHandle, useRef, useState } from "react";
import { AppState, StyleSheet, View } from "react-native";
import { useReducedMotion } from "react-native-reanimated";

// =================================================================================================
// How the app plays the pony and the knight (assets/rive/pony-knight.riv, made in rive/pony-knight).
// An example: no screen uses it yet. The file runs itself: it idles at random, plays its 6 s story
// (the sniff, the knight's wink, the recoil, the smile) every 12 to 20 s and answers a touch on the
// pony or the knight with the 2.2 s "who blinked?" reaction. All the app does is tell it when it may
// move (`isActive`) and stop drawing it when nobody can see it (`paused`). It is driven through its
// view model, the way the map's figures are (src/features/map/rive-figure.tsx).
// =================================================================================================

const PONY_KNIGHT_FILE = require("../../../assets/rive/pony-knight.riv") as number;

/** The artboard is a square of 1254. */
const ARTBOARD = 1254;

/**
 * The part of the artboard the two ever draw in (the idle, the story, the tap reaction; no ground
 * line), in artboard pixels: measured on rendered frames as x 50 to 1087, y 339 to 980, with a few
 * pixels around it. The box on screen is this part; the rest of the square is empty and spills out.
 */
const CROP = { x: 46, y: 335, width: 1046, height: 650 };

/** The file takes 300 ms to come back to the pose at rest once `isActive` is false. */
const SETTLE_MS = 350;

/**
 * Coming into view, each figure waits its own random time before it starts to move, so two on one
 * screen do not start their counts together. The file's own count to the first story (12 to 20 s)
 * starts after this.
 */
const WAKE_JITTER_MS = 2000;

/**
 * What the app can ask of the two. A request is taken when the part it moves is free (the table in
 * the README); one that is not taken is lost and nothing breaks.
 */
export type PonyKnightHandle = {
  /** The tap reaction, as if one of them had been touched. */
  tap: () => void;
  /** The whole 6 s story now. */
  playStory: () => void;
  /** One blink of the pony. */
  blink: () => void;
  earFlick: () => void;
  tailSwish: () => void;
};

type PonyKnightProps = {
  /** Width in points. The height follows from the crop (about six tenths of it). */
  width: number;
  /** It is on screen. The screen knows; false stops the two and, a moment later, stops drawing them. */
  visible: boolean;
  /** The blue ground line under them: off unless asked for, like the file's own default. */
  ground?: boolean;
  ref?: Ref<PonyKnightHandle>;
  /** The 6 s story has just started, by itself or not. */
  onStory?: () => void;
  /** The tap reaction has just started. */
  onTapReaction?: () => void;
};

export function PonyKnight({ width, visible, ground = false, ref, onStory, onTapReaction }: PonyKnightProps) {
  const still = useReducedMotion();
  const inFront = useAppInFront();
  /** They may move: on screen, the app in front, Reduce Motion off. */
  const awake = visible && inFront && !still;

  const { riveFile } = useRiveFile(PONY_KNIGHT_FILE);
  const { instance } = useViewModelInstance(riveFile, { async: true });
  const { value: isActive, setValue: setActive } = useRiveBoolean("isActive", instance);
  const { value: showGround, setValue: setGround } = useRiveBoolean("showGround", instance);

  // What the app fires.
  const tap = useRiveTrigger("onTap", instance).trigger;
  const playStory = useRiveTrigger("playStory", instance).trigger;
  const blink = useRiveTrigger("blink", instance).trigger;
  const earFlick = useRiveTrigger("earFlick", instance).trigger;
  const tailSwish = useRiveTrigger("tailSwish", instance).trigger;
  useImperativeHandle(ref, () => ({ tap, playStory, blink, earFlick, tailSwish }), [tap, playStory, blink, earFlick, tailSwish]);

  // What the file fires, when the performance really starts.
  useRiveTrigger("storyStarted", instance, { onTrigger: onStory });
  useRiveTrigger("tapStarted", instance, { onTrigger: onTapReaction });

  /** The values are undefined until the instance is there. */
  const ready = isActive !== undefined;
  const [paused, setPaused] = useState(false);
  // The setter changes with every value it sets: an effect keyed on it would run again on its own
  // `setActive(false)` and never let the file's count to its story finish.
  const setActiveRef = useRef(setActive);
  setActiveRef.current = setActive;

  // Asleep: `isActive` false brings the two back to the pose at rest and stops the file's own count
  // to the next story; once they are there the view stops drawing. Awake: the view draws again and,
  // after this figure's own random wait, `isActive` true starts the idle and a fresh count of 12 to
  // 20 s, so they never come back with a story that was due. The only timers are the two below, and
  // none outlives the effect: leaving the screen (unmount) clears them.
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

  const scale = width / CROP.width;
  const side = ARTBOARD * scale;

  return (
    <View
      style={{ width, height: CROP.height * scale }}
      accessible={false}
      importantForAccessibility="no-hide-descendants"
    >
      {/* Drawn once its own instance is there, so the view binds it from the start. */}
      {riveFile && instance ? (
        <RiveView
          file={riveFile}
          dataBind={instance}
          autoPlay
          paused={paused}
          fit={Fit.Contain}
          style={[styles.artboard, { width: side, height: side, left: -CROP.x * scale, top: -CROP.y * scale }]}
          onError={(error) => {
            if (__DEV__) console.warn("Pony and knight:", error.message);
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

const styles = StyleSheet.create({ artboard: { position: "absolute" } });
