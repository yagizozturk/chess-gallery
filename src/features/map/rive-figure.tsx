import { Fit, RiveView, useRiveBoolean, useRiveFile, useViewModelInstance } from "@rive-app/react-native";
import { useIsFocused } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { AppState, StyleSheet, View } from "react-native";
import { useReducedMotion } from "react-native-reanimated";

import { RIVE_ARTBOARD, RIVE_FIGURES, type RiveFigureId } from "@/features/map/rive-figures";

// =================================================================================================
// A Rive figure of the map (rive-figures.ts) in its box. The file runs itself: it idles and plays its
// story on its own timing (each README in rive/). The map only says when it may move (`isActive`, the
// view model every one of them has) and stops drawing it when nobody can see it (`paused`): another
// tab in front, the app in the background, Reduce Motion on. Touches go through it (side-decoration.tsx),
// so a touch meant for a step or for scrolling is never taken.
// =================================================================================================

const FILES: Record<RiveFigureId, number> = {
  elephant: require("../../../assets/rive/elephant.riv") as number,
  "pawn-dream": require("../../../assets/rive/pawn-dream.riv") as number,
  thinker: require("../../../assets/rive/thinker.riv") as number,
  scream: require("../../../assets/rive/scream.riv") as number,
  "mona-lisa-map": require("../../../assets/rive/mona-lisa-map.riv") as number,
  "pony-knight": require("../../../assets/rive/pony-knight.riv") as number,
  "starry-kitten": require("../../../assets/rive/starry-kitten.riv") as number,
};

/** The files take about 300 ms to come back to their pose at rest once `isActive` is false. */
const SETTLE_MS = 350;

/** Each figure waits its own random time before it moves, so two on one screen do not start together. */
const WAKE_JITTER_MS = 2000;

/** False while the app is in the background or on its way there. */
function useAppInFront(): boolean {
  const [inFront, setInFront] = useState(AppState.currentState === "active");
  useEffect(() => {
    const subscription = AppState.addEventListener("change", (state) => setInFront(state === "active"));
    return () => subscription.remove();
  }, []);
  return inFront;
}

/** The figure in a box of `width` × `height`: the box is its crop, the rest of the artboard spills out, empty. */
export function RiveFigure({ id, width, height }: { id: RiveFigureId; width: number; height: number }) {
  const figure = RIVE_FIGURES.find((one) => one.id === id)!;
  const scale = width / figure.crop.width;
  const side = RIVE_ARTBOARD * scale;

  const focused = useIsFocused();
  const inFront = useAppInFront();
  const still = useReducedMotion();
  const awake = focused && inFront && !still;

  const { riveFile } = useRiveFile(FILES[id]);
  const { instance } = useViewModelInstance(riveFile, { async: true });
  const { value: isActive, setValue: setActive } = useRiveBoolean("isActive", instance);
  const ready = isActive !== undefined;
  const [paused, setPaused] = useState(false);
  // The setter changes with every value it sets: an effect keyed on it would run again on its own
  // `setActive(false)` and never let the file's count to its story finish.
  const setActiveRef = useRef(setActive);
  setActiveRef.current = setActive;

  // Asleep: back to the pose at rest, then no more drawing. Awake: drawing again and, after this
  // figure's own wait, moving. No timer outlives the effect.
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

  return (
    <View style={{ width, height }}>
      {riveFile && instance ? (
        <RiveView
          file={riveFile}
          dataBind={instance}
          autoPlay
          paused={paused}
          fit={Fit.Contain}
          style={[styles.artboard, { width: side, height: side, left: -figure.crop.x * scale, top: -figure.crop.y * scale }]}
          onError={(error) => {
            if (__DEV__) console.warn(`Map figure ${id}:`, error.message);
          }}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({ artboard: { position: "absolute" } });
