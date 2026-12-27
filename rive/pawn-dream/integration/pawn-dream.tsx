import { Fit, RiveView, useRiveBoolean, useRiveFile, useRiveTrigger, useViewModelInstance } from "@rive-app/react-native";
import { Image, type ImageSource } from "expo-image";
import { useEffect, useRef, useState } from "react";
import { AppState, Pressable, StyleSheet, View } from "react-native";
import { useReducedMotion } from "react-native-reanimated";

// =================================================================================================
// The pawn that sees a queen in its mirror (assets/rive/pawn-dream.riv, made in rive/pawn-dream): a
// decoration for the map. Left alone it breathes, blinks and looks around, and every 12 to 20 s it
// plays its 6 s story; a tap makes it jump. The file times all of that itself, with its own random
// waits. This component only tells it when it may act (`isActive`), passes the tap on (`onTap`), and
// stops it drawing while it is off screen or the app is in the background.
//
// The still picture (rive/pawn-dream/preview/still.png, the file's first frame) shows first, under the
// file, for its first moment; it stays instead of the file if the file fails to play, and with Reduce
// Motion on.
//
// This is the example that goes with the file. It is not placed on the map yet: move it to
// src/features/map (and the still picture to assets/map) when it is.
// =================================================================================================

const PAWN_FILE = require("../../../assets/rive/pawn-dream.riv") as number;
const PAWN_STILL: ImageSource = require("../preview/still.png");

/** How long the still picture stays under the file: the Rive view draws nothing for its first moment. */
const STILL_MS = 600;

/**
 * From coming on screen to `isActive`: between the two, picked at random. The file needs 0.3 s with
 * `isActive` off to ease back to rest if it was stopped in the middle of something; the random rest keeps
 * several of them on the map, and two launches of the app, from moving in step. Once `isActive` is on,
 * the file itself waits 8 to 13 s before its first story, so coming back on screen never starts one.
 */
const ACTIVE_AFTER_MS = { min: 400, max: 3000 };

type PawnDreamProps = {
  /** Its width and height in points: the picture is square (1254 × 1254 in the file). */
  size: number;
  /** It is on the screen. Off screen it stops drawing, and its wait for the next story starts over. */
  onScreen: boolean;
};

export function PawnDream({ size, onScreen }: PawnDreamProps) {
  const still = useReducedMotion();
  const [failed, setFailed] = useState(false);
  return (
    <View style={{ width: size, height: size }} accessible={false} importantForAccessibility="no-hide-descendants">
      {still || failed ? <StillPawn /> : <MovingPawn onScreen={onScreen} onFail={() => setFailed(true)} />}
    </View>
  );
}

function StillPawn() {
  return <Image source={PAWN_STILL} style={StyleSheet.absoluteFill} contentFit="contain" accessible={false} />;
}

/** The app is in front. In the background nothing draws, and the wait starts over on the way back. */
function useForeground(): boolean {
  const [foreground, setForeground] = useState(AppState.currentState === "active");
  useEffect(() => {
    const subscription = AppState.addEventListener("change", (state) => setForeground(state === "active"));
    return () => subscription.remove();
  }, []);
  return foreground;
}

function MovingPawn({ onScreen, onFail }: { onScreen: boolean; onFail: () => void }) {
  const { riveFile } = useRiveFile(PAWN_FILE);
  const { instance } = useViewModelInstance(riveFile, { async: true });
  // The setter changes with every value it sets: an effect keyed on it would run again on its own
  // `setActive(false)` and never let the file's count to its story finish.
  const { value: isActive, setValue: setActiveValue } = useRiveBoolean("isActive", instance);
  const setActiveRef = useRef(setActiveValue);
  setActiveRef.current = setActiveValue;
  const tap = useRiveTrigger("onTap", instance).trigger;
  const foreground = useForeground();
  /** The value is undefined until the property is there: only then does a set reach the file. */
  const ready = Boolean(riveFile && instance) && isActive !== undefined;
  const playing = onScreen && foreground;

  /** The file has had its time to draw: the still picture under it goes. */
  const [drawn, setDrawn] = useState(false);
  useEffect(() => {
    if (!ready) return;
    const timer = setTimeout(() => setDrawn(true), STILL_MS);
    return () => clearTimeout(timer);
  }, [ready]);

  // `isActive` goes off the moment it stops playing (and at the start: the file's own default is on),
  // and on again a random moment after it plays. The file reads the value on its next frame, so one set
  // while it is stopped is the first thing it sees when it draws again.
  useEffect(() => {
    if (!ready) return;
    const setActive = (on: boolean) => setActiveRef.current(on);
    setActive(false);
    if (!playing) return;
    const wait = ACTIVE_AFTER_MS.min + Math.random() * (ACTIVE_AFTER_MS.max - ACTIVE_AFTER_MS.min);
    const timer = setTimeout(() => setActive(true), wait);
    return () => clearTimeout(timer);
  }, [ready, playing]);

  return (
    // The file answers a tap with its 1.8 s reaction and ignores a second one until that is over, so
    // there is nothing to count or to hold back here.
    <Pressable style={StyleSheet.absoluteFill} onPress={tap} accessible={false}>
      {drawn ? null : <StillPawn />}
      {/* Drawn once its own instance is there, so the view binds it from the start. */}
      {riveFile && instance ? (
        <RiveView
          file={riveFile}
          dataBind={instance}
          autoPlay
          paused={!playing}
          // The timelines are keyed at 60 frames a second: a 120 Hz screen would draw every frame twice.
          frameRate={60}
          fit={Fit.Contain}
          style={StyleSheet.absoluteFill}
          // The touch belongs to the Pressable: the view must not take it, or the map would not scroll
          // from here.
          pointerEvents="none"
          onError={(error) => {
            if (__DEV__) console.warn("Pawn dream:", error.message);
            onFail();
          }}
        />
      ) : null}
    </Pressable>
  );
}
