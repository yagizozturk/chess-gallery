import {
  Fit,
  RiveView,
  useRiveBoolean,
  useRiveFile,
  useRiveNumber,
  useRiveTrigger,
  useViewModelInstance,
} from "@rive-app/react-native";
import { type Ref, useEffect, useImperativeHandle, useRef, useState } from "react";
import { AppState, StyleSheet, View } from "react-native";
import { useReducedMotion } from "react-native-reanimated";

// =================================================================================================
// How the app plays the streak flight (assets/rive/streak-flight.riv, made in rive/streak-flight).
// An example: no screen uses it yet. The horse waits on its cloud, takes off, flies for as long as
// the app wants and leaves the screen; then the file says `flightCompleted` and the app shows the
// streak result over the empty sky.
//
// The file is driven through its view model, the way every Rive file in this app is: the runtime the
// app ships (@rive-app/react-native, new backend) throws on state machine inputs and on Rive event
// listeners. So `startFlight`, `finishFlight`, `flightSpeed`, `isFlying` and `flightCompleted` are
// view model properties with those names.
// =================================================================================================

const STREAK_FLIGHT_FILE = require("../../../assets/rive/streak-flight.riv") as number;

/** From `startFlight` to the first frame of Flying: Anticipation (0.45 s) and Takeoff (0.65 s). */
export const LAUNCH_MS = 1100;
/** One loop of Flying. */
export const FLYING_LOOP_MS = 2700;
/** From `finishFlight` to `flightCompleted`: FinalBoost. */
export const BOOST_MS = 700;

/** The Rive view draws nothing for its first moments, so the horse sits on its cloud this long first. */
const START_DELAY_MS = 400;
/** If the file never answers, the screen behind must still come: this long after the answer was due. */
const GIVE_UP_MS = 2000;

export type StreakFlightHandle = {
  /** Take off now (for `autoStart={false}`). After a finished flight it plays again from the cloud. */
  start: () => void;
  /** Leave the screen now (for `flyFor={null}`). Before Flying is reached it is remembered. */
  finish: () => void;
};

type StreakFlightProps = {
  /** Take off by itself once the file is there. */
  autoStart?: boolean;
  /**
   * How long the horse flies, in ms, between the takeoff and the final boost. One loop by default,
   * which makes the whole flight 4.5 s. `null`: it flies until `finish()`.
   */
  flyFor?: number | null;
  /** How fast the sky goes by: 1 is the drawing's speed, 2 twice as fast. The horse keeps its own pace. */
  speed?: number;
  /** The horse has left the screen (or will not fly: Reduce Motion, a file that does not play). Once. */
  onCompleted: () => void;
  /** The horse is in the air or not, as the file says it. */
  onFlyingChange?: (flying: boolean) => void;
  ref?: Ref<StreakFlightHandle>;
};

/** Fills its parent: the artboard is 600 x 1066 and covers the box, cropped at the sides on a tall phone. */
export function StreakFlight({
  autoStart = true,
  flyFor = FLYING_LOOP_MS,
  speed = 1,
  onCompleted,
  onFlyingChange,
  ref,
}: StreakFlightProps) {
  const still = useReducedMotion();
  const inFront = useAppInFront();

  const { riveFile, error } = useRiveFile(STREAK_FLIGHT_FILE);
  const { instance } = useViewModelInstance(riveFile, { async: true });

  // What the app fires and sets.
  const startFlight = useRiveTrigger("startFlight", instance).trigger;
  const finishFlight = useRiveTrigger("finishFlight", instance).trigger;
  const { value: flightSpeed, setValue: setFlightSpeed } = useRiveNumber("flightSpeed", instance);
  // What the file says.
  const { value: isFlying } = useRiveBoolean("isFlying", instance);

  // The setters and the callbacks may change with every render: the effects below read them from here,
  // so that a new function never restarts a flight.
  const latest = useRef({ startFlight, finishFlight, onCompleted, onFlyingChange });
  latest.current = { startFlight, finishFlight, onCompleted, onFlyingChange };

  /** `onCompleted` is said once per flight, whoever says it first. */
  const done = useRef(false);
  const complete = () => {
    if (done.current) return;
    done.current = true;
    latest.current.onCompleted();
  };
  useRiveTrigger("flightCompleted", instance, { onTrigger: complete });

  /** The values are undefined until the instance is there. */
  const ready = isFlying !== undefined;
  /** A flight was asked for: counted, so that asking again starts the timers again. */
  const [flight, setFlight] = useState(0);
  const [failed, setFailed] = useState(false);
  const cannotFly = still || failed || error != null;

  useImperativeHandle(
    ref,
    () => ({
      start: () => setFlight((n) => n + 1),
      finish: () => latest.current.finishFlight(),
    }),
    [],
  );

  // No flight to show: the screen behind comes at once.
  useEffect(() => {
    if (cannotFly) complete();
    // `complete` reads refs only, so it is not a dependency.
  }, [cannotFly]);

  useEffect(() => {
    if (ready && autoStart) setFlight((n) => (n === 0 ? 1 : n));
  }, [ready, autoStart]);

  // One flight: take off, and, unless the app finishes it itself, leave after `flyFor`. If the app
  // goes to the background the view stops and these timers do not: back in front, the horse leaves
  // at once. No timer outlives the effect.
  useEffect(() => {
    if (!ready || cannotFly || flight === 0) return;
    done.current = false;
    const timers = [setTimeout(() => latest.current.startFlight(), START_DELAY_MS)];
    if (flyFor != null) {
      const finishAt = START_DELAY_MS + LAUNCH_MS + flyFor;
      timers.push(setTimeout(() => latest.current.finishFlight(), finishAt));
      timers.push(setTimeout(complete, finishAt + BOOST_MS + GIVE_UP_MS));
    }
    return () => timers.forEach(clearTimeout);
  }, [ready, cannotFly, flight, flyFor]);

  useEffect(() => {
    if (flightSpeed !== undefined && flightSpeed !== speed) setFlightSpeed(speed);
  }, [speed, flightSpeed, setFlightSpeed]);

  useEffect(() => {
    if (isFlying !== undefined) latest.current.onFlyingChange?.(isFlying);
  }, [isFlying]);

  if (cannotFly) return null;

  return (
    <View style={StyleSheet.absoluteFill} accessible={false} importantForAccessibility="no-hide-descendants">
      {/* Drawn once its own instance is there, so the view binds it from the start. */}
      {riveFile && instance ? (
        <RiveView
          file={riveFile}
          dataBind={instance}
          autoPlay
          paused={!inFront}
          fit={Fit.Cover}
          style={StyleSheet.absoluteFill}
          onError={(riveError) => {
            if (__DEV__) console.warn("Streak flight:", riveError.message);
            setFailed(true);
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

// -------------------------------------------------------------------------------------------------
// On a screen: the flight plays over the dark wall, and the result fades in when it is done.
//
//   const [landed, setLanded] = useState(false);
//   return (
//     <View style={{ flex: 1, backgroundColor: "#100E33" }}>
//       <StreakFlight onCompleted={() => setLanded(true)} />
//       {landed ? <DayStreakResult /> : null}
//     </View>
//   );
//
// A flight the app ends itself (it waits for a request, say):
//
//   const flightRef = useRef<StreakFlightHandle>(null);
//   <StreakFlight ref={flightRef} flyFor={null} speed={1.4} onCompleted={showResult} />
//   ...
//   flightRef.current?.finish();
// -------------------------------------------------------------------------------------------------
