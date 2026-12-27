import {
  Fit,
  RiveView,
  useRiveBoolean,
  useRiveFile,
  useRiveTrigger,
  useViewModelInstance,
} from "@rive-app/react-native";
import { useEffect } from "react";
import { StyleSheet, View } from "react-native";

// =================================================================================================
// How the app plays the elephant (assets/rive/elephant.riv, made in rive/elephant). An example: no
// screen uses it yet. The file is driven through its view model, the way Lisa is
// (src/features/splash/lisa.tsx): `isActive` chooses between the story and resting, `showGround`
// shows the ground line, `onTap` plays the tap reaction. A touch on the elephant itself plays that
// reaction without the app: the file listens for it.
// =================================================================================================

const ELEPHANT_FILE = require("../../../assets/rive/elephant.riv") as number;

type ElephantProps = {
  /** Width and height in points: the artboard is square (1254 × 1254). */
  size: number;
  /** True plays the story in a loop, false rests (breath, blinks, a slow tail). */
  active: boolean;
  /** The blue ground line under the elephant: off unless asked for, like the file's own default. */
  ground?: boolean;
  /** Give it a new number to play the tap reaction from the app. */
  tapKey?: number;
};

export function Elephant({ size, active, ground = false, tapKey = 0 }: ElephantProps) {
  const { riveFile } = useRiveFile(ELEPHANT_FILE);
  const { instance } = useViewModelInstance(riveFile, { async: true });
  const { value: isActive, setValue: setActive } = useRiveBoolean("isActive", instance);
  const { value: showGround, setValue: setGround } = useRiveBoolean("showGround", instance);
  const tap = useRiveTrigger("onTap", instance).trigger;

  // The values are undefined until the instance is there; after that the file follows the props.
  useEffect(() => {
    if (isActive !== undefined && isActive !== active) setActive(active);
  }, [active, isActive, setActive]);

  useEffect(() => {
    if (showGround !== undefined && showGround !== ground) setGround(ground);
  }, [ground, showGround, setGround]);

  // The file drops a trigger that arrives while it blends between two states (at most 0.4 s).
  useEffect(() => {
    if (instance && tapKey > 0) tap();
  }, [instance, tapKey, tap]);

  return (
    <View style={{ width: size, height: size }}>
      {/* Drawn once its own instance is there, so the view binds it from the start. */}
      {riveFile && instance ? (
        <RiveView
          file={riveFile}
          dataBind={instance}
          autoPlay
          fit={Fit.Contain}
          style={StyleSheet.absoluteFill}
          onError={(error) => {
            if (__DEV__) console.warn("Elephant:", error.message);
          }}
        />
      ) : null}
    </View>
  );
}
