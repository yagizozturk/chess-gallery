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
// How the app plays the Starry Kitten (assets/rive/starry-kitten.riv, made in rive/starry-kitten).
// An example: no screen uses it yet. The file runs itself: the painting twinkles, the kitten idles at
// random, plays its 8 s story (a yellow paw print on the Starry Night, which turns into a star) every
// 12 to 20 s and answers a touch on the kitten, the canvas or the paint pot with the 2.5 s "I am the
// artist!" reaction. All the app does is tell it when it may move (`isActive`) and stop drawing it
// when nobody can see it (`paused`). It is driven through its view model, the way the map's figures
// are (src/features/map/rive-figure.tsx).
// =================================================================================================

const STARRY_KITTEN_FILE = require("../../../assets/rive/starry-kitten.riv") as number;

/** The artboard is a square of 1254. */
const ARTBOARD = 1254;

/**
 * The part of the artboard the picture ever draws in (the idle, the story, the tap reaction with its
 * jump; no ground line), in artboard pixels: measured on rendered frames as x 94 to 1195, y 303 to
 * 968, with a few pixels around it. The box on screen is this part; the rest of the square is empty
 * and spills out.
 */
const CROP = { x: 90, y: 299, width: 1109, height: 673 };

/** The file takes 300 ms to come back to the pose at rest once `isActive` is false. */
const SETTLE_MS = 350;

/**
 * Coming into view, each figure waits its own random time before it starts to move, so two on one
 * screen do not start their counts together. The file's own count to the first story (12 to 20 s)
 * starts after this.
 */
const WAKE_JITTER_MS = 2000;

/**
 * What the app can ask of the kitten. It takes a request when the part it moves is free (the table in
 * the README); one that is not taken is lost and nothing breaks.
 */
export type StarryKittenHandle = {
  /** The tap reaction, as if it had been touched. */
  tap: () => void;
  /** The whole 8 s story now. */
  playStory: () => void;
  blink: () => void;
  earTwitch: () => void;
  tailWag: () => void;
  lookAtPainting: () => void;
  lookAtPaintPot: () => void;
  /** The stars of the painting flare once. */
  sparkle: () => void;
};

type StarryKittenProps = {
  /** Width in points. The height follows from the crop (about three fifths of it). */
  width: number;
  /** It is on screen. The screen knows; false stops the kitten and, a moment later, stops drawing it. */
  visible: boolean;
  /** The blue ground line: off unless asked for, like the file's own default. */
  ground?: boolean;
  ref?: Ref<StarryKittenHandle>;
  /** The 8 s story has just started, by itself or not. */
  onStory?: () => void;
  /** The tap reaction has just started. */
  onTapReaction?: () => void;
  /** The paw has just gone into the paint. */
  onPawDipped?: () => void;
  /** The paw has just touched the canvas: the moment for a haptic or a sound. The file has neither. */
  onPawStamped?: () => void;
};

export function StarryKitten({
  width,
  visible,
  ground = false,
  ref,
  onStory,
  onTapReaction,
  onPawDipped,
  onPawStamped,
}: StarryKittenProps) {
  const still = useReducedMotion();
  const inFront = useAppInFront();
  /** It may move: on screen, the app in front, Reduce Motion off. */
  const awake = visible && inFront && !still;

  const { riveFile } = useRiveFile(STARRY_KITTEN_FILE);
  const { instance } = useViewModelInstance(riveFile, { async: true });
  const { value: isActive, setValue: setActive } = useRiveBoolean("isActive", instance);
  const { value: showGround, setValue: setGround } = useRiveBoolean("showGround", instance);

  // What the app fires.
  const tap = useRiveTrigger("onTap", instance).trigger;
  const playStory = useRiveTrigger("playStory", instance).trigger;
  const blink = useRiveTrigger("blink", instance).trigger;
  const earTwitch = useRiveTrigger("earTwitch", instance).trigger;
  const tailWag = useRiveTrigger("tailWag", instance).trigger;
  const lookAtPainting = useRiveTrigger("lookAtPainting", instance).trigger;
  const lookAtPaintPot = useRiveTrigger("lookAtPaintPot", instance).trigger;
  const sparkle = useRiveTrigger("sparkle", instance).trigger;
  useImperativeHandle(
    ref,
    () => ({ tap, playStory, blink, earTwitch, tailWag, lookAtPainting, lookAtPaintPot, sparkle }),
    [tap, playStory, blink, earTwitch, tailWag, lookAtPainting, lookAtPaintPot, sparkle],
  );

  // What the file fires, when the thing really happens.
  useRiveTrigger("storyStarted", instance, { onTrigger: onStory });
  useRiveTrigger("tapStarted", instance, { onTrigger: onTapReaction });
  useRiveTrigger("pawDipped", instance, { onTrigger: onPawDipped });
  useRiveTrigger("pawStamped", instance, { onTrigger: onPawStamped });

  /** The values are undefined until the instance is there. */
  const ready = isActive !== undefined;
  const [paused, setPaused] = useState(false);
  // The setter changes with every value it sets: an effect keyed on it would run again on its own
  // `setActive(false)` and never let the file's count to its story finish.
  const setActiveRef = useRef(setActive);
  setActiveRef.current = setActive;

  // Asleep: `isActive` false brings the picture back to the pose at rest (a clean paw, a clean canvas)
  // and stops the file's own count to the next story; once it is there the view stops drawing. Awake:
  // the view draws again and, after this figure's own random wait, `isActive` true starts the idle
  // and a fresh count of 12 to 20 s, so the kitten never comes back with the story. No timer outlives
  // the effect.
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
            if (__DEV__) console.warn("Starry Kitten:", error.message);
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
