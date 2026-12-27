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
// How the app plays Mona Lisa, the map figure (assets/rive/mona-lisa-map.riv, made in
// rive/mona-lisa-map). An example: no screen uses it yet. The file runs itself: it idles at random,
// plays its 8 s story (the knight from c7 to e6 and back) every 12 to 20 s and answers a touch on the
// painting, the board or the hand with the 2.5 s "our little secret" reaction. All the app does is
// tell it when it may move (`isActive`) and stop drawing it when nobody can see it (`paused`). It is
// driven through its view model, the way the map's other figures are (src/features/map/rive-figure.tsx).
// =================================================================================================

const MONA_LISA_FILE = require("../../../assets/rive/mona-lisa-map.riv") as number;

/** The artboard is a square of 1254. */
const ARTBOARD = 1254;

/**
 * The part of the artboard she ever draws in (the idle, the story, the tap reaction; no ground line),
 * in artboard pixels: measured on rendered frames as x 145 to 1111, y 273 to 995, with a few pixels
 * around it. The box on screen is this part; the rest of the square is empty and spills out.
 */
const CROP = { x: 141, y: 270, width: 975, height: 729 };

/** The file takes 300 ms to come back to the pose at rest once `isActive` is false. */
const SETTLE_MS = 350;

/**
 * Coming into view, each figure waits its own random time before it starts to move, so two on one
 * screen do not start their counts together. The file's own count to the first story (12 to 20 s)
 * starts after this.
 */
const WAKE_JITTER_MS = 2000;

/**
 * What the app can ask of her. She takes a request when the part it moves is free (the table in the
 * README); one that is not taken is lost and nothing breaks.
 */
export type MonaLisaHandle = {
  /** The tap reaction, as if she had been touched. */
  tap: () => void;
  /** The whole 8 s story now. */
  playStory: () => void;
  /** Only the knight move, c7 to e6 and back, with her eyes on it (6.2 s). */
  playKnightMove: () => void;
  blink: () => void;
  wink: () => void;
  smile: () => void;
  lookAtPlayer: () => void;
  lookAtBoard: () => void;
};

type MonaLisaProps = {
  /** Width in points. The height follows from the crop (about three quarters of it). */
  width: number;
  /** It is on screen. The map knows; false stops her and, a moment later, stops drawing her. */
  visible: boolean;
  /** The blue ground line under the painting and the board: off unless asked for, like the file's own default. */
  ground?: boolean;
  ref?: Ref<MonaLisaHandle>;
  /** The 8 s story has just started, by itself or not. */
  onStory?: () => void;
  /** The tap reaction has just started. */
  onTapReaction?: () => void;
  /** The knight has just been let go on e6: the moment for a haptic or a sound. The file has neither. */
  onKnightPlaced?: () => void;
};

export function MonaLisa({ width, visible, ground = false, ref, onStory, onTapReaction, onKnightPlaced }: MonaLisaProps) {
  const still = useReducedMotion();
  const inFront = useAppInFront();
  /** She may move: on screen, the app in front, Reduce Motion off. */
  const awake = visible && inFront && !still;

  const { riveFile } = useRiveFile(MONA_LISA_FILE);
  const { instance } = useViewModelInstance(riveFile, { async: true });
  const { value: isActive, setValue: setActive } = useRiveBoolean("isActive", instance);
  const { value: showGround, setValue: setGround } = useRiveBoolean("showGround", instance);

  // What the app fires.
  const tap = useRiveTrigger("onTap", instance).trigger;
  const playStory = useRiveTrigger("playStory", instance).trigger;
  const playKnightMove = useRiveTrigger("playKnightMove", instance).trigger;
  const blink = useRiveTrigger("blink", instance).trigger;
  const wink = useRiveTrigger("wink", instance).trigger;
  const smile = useRiveTrigger("smile", instance).trigger;
  const lookAtPlayer = useRiveTrigger("lookAtPlayer", instance).trigger;
  const lookAtBoard = useRiveTrigger("lookAtBoard", instance).trigger;
  useImperativeHandle(
    ref,
    () => ({ tap, playStory, playKnightMove, blink, wink, smile, lookAtPlayer, lookAtBoard }),
    [tap, playStory, playKnightMove, blink, wink, smile, lookAtPlayer, lookAtBoard],
  );

  // What the file fires, when the performance really starts.
  useRiveTrigger("storyStarted", instance, { onTrigger: onStory });
  useRiveTrigger("tapStarted", instance, { onTrigger: onTapReaction });
  useRiveTrigger("knightPlaced", instance, { onTrigger: onKnightPlaced });

  /** The values are undefined until the instance is there. */
  const ready = isActive !== undefined;
  const [paused, setPaused] = useState(false);
  // The setter changes with every value it sets: an effect keyed on it would run again on its own
  // `setActive(false)` and never let the file's count to its story finish.
  const setActiveRef = useRef(setActive);
  setActiveRef.current = setActive;

  // Asleep: `isActive` false brings her back to the pose at rest (the knight on c7) and stops the
  // file's own count to the next story; once she is there the view stops drawing. Awake: the view
  // draws again and, after this figure's own random wait, `isActive` true starts the idle and a
  // fresh count of 12 to 20 s, so she never comes back with the story. No timer outlives the effect.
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
            if (__DEV__) console.warn("Mona Lisa:", error.message);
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
