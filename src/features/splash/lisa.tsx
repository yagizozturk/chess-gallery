import { createAudioPlayer } from "expo-audio";
import { Fit, RiveView, useRiveFile, useRiveTrigger, useViewModelInstance } from "@rive-app/react-native";
import { Image } from "expo-image";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { type StyleProp, StyleSheet, View, type ViewStyle } from "react-native";
import { useReducedMotion } from "react-native-reanimated";

import { getSoundEnabled } from "@/features/settings/sound-setting";

// =================================================================================================
// Lisa, on the splash and on the welcome screen (assets/rive/monalisa.riv, made in rive/monalisa):
// she breathes and blinks on her own and, where she is asked to, plays her knight once. The still
// picture (assets/splash/lisa.png, the same drawing) shows first, under her file, until she moves;
// it stays instead of her if the file fails to play, and with Reduce Motion on. When the knight lands
// on its new square, the board's right-move sound (assets/audio/dogru_hamle.wav) plays, if game sounds are on.
// =================================================================================================

const LISA_FILE = require("../../../assets/rive/monalisa.riv") as number;
const LISA_STILL = require("../../../assets/splash/lisa.png");
const MOVE_SOUND = require("../../../assets/audio/dogru_hamle.wav");

/**
 * From her file being on screen to her move. The Rive view draws nothing for its first moment (about
 * 0.4 s in the simulator); the still picture under it covers that, and goes when she moves.
 */
export const PLAY_AFTER_MS = 1000;

/**
 * Her move, from `play` to her hand off the knight on its new square: Grab 24 + Carry 90 + Release 54
 * frames at 60 fps, played at the file's 1.3x speed.
 */
export const MOVE_MS = 2150;

/** From `play` to the knight set down on its new square: Grab 0.31 s + Carry 1.15 s. */
export const LAND_MS = 1460;

/** The move sound as the knight lands. A missed sound is fine, a crash is not. */
function playMoveSound() {
  if (!getSoundEnabled()) return;
  try {
    const player = createAudioPlayer(MOVE_SOUND);
    const subscription = player.addListener("playbackStatusUpdate", (status) => {
      if (!status.didJustFinish) return;
      subscription.remove();
      player.release();
    });
    player.play();
  } catch {
    // no audio
  }
}

type LisaProps = {
  /** The box she is drawn in; she keeps her own ratio inside it. */
  style: StyleProp<ViewStyle>;
  /** She plays her knight once. Without it she only breathes and blinks. */
  moves: boolean;
  /**
   * She is on screen and will move: called with how long until her move is over (0 if she then
   * fails to play). Never called for the still picture.
   */
  onMoving?: (ms: number) => void;
};

export function Lisa({ style, moves, onMoving }: LisaProps) {
  const still = useReducedMotion();
  const [failed, setFailed] = useState(false);
  return (
    <View style={style} accessible={false} importantForAccessibility="no-hide-descendants">
      {still || failed ? (
        <StillLisa />
      ) : (
        <MovingLisa moves={moves} onMoving={onMoving} onFail={() => setFailed(true)} />
      )}
    </View>
  );
}

function StillLisa() {
  return <Image source={LISA_STILL} style={StyleSheet.absoluteFill} contentFit="contain" accessible={false} />;
}

type MovingLisaProps = Pick<LisaProps, "moves" | "onMoving"> & { onFail: () => void };

function MovingLisa({ moves, onMoving, onFail }: MovingLisaProps) {
  const { riveFile } = useRiveFile(LISA_FILE);
  const { instance } = useViewModelInstance(riveFile, { async: true });
  const play = useRiveTrigger("play", instance).trigger;
  const ready = Boolean(riveFile && instance);

  const onMovingRef = useRef(onMoving);
  useLayoutEffect(() => {
    onMovingRef.current = onMoving;
  });

  /** Her file has had its time to draw: the still picture under it goes. */
  const [drawn, setDrawn] = useState(false);

  // One move. The file ignores `play` while she moves, and a second one would take the knight back.
  useEffect(() => {
    if (!ready) return;
    if (moves) onMovingRef.current?.(PLAY_AFTER_MS + MOVE_MS);
    let landing: ReturnType<typeof setTimeout> | undefined;
    const timer = setTimeout(() => {
      setDrawn(true);
      if (!moves) return;
      play();
      landing = setTimeout(playMoveSound, LAND_MS);
    }, PLAY_AFTER_MS);
    return () => {
      clearTimeout(timer);
      clearTimeout(landing);
    };
  }, [ready, moves, play]);

  return (
    <>
      {drawn ? null : <StillLisa />}
      {/* Drawn once her own instance is there, so the view binds it from the start. */}
      {riveFile && instance ? (
        <RiveView
          file={riveFile}
          dataBind={instance}
          autoPlay
          fit={Fit.Contain}
          style={StyleSheet.absoluteFill}
          onError={(error) => {
            if (__DEV__) console.warn("Lisa:", error.message);
            onMovingRef.current?.(0);
            onFail();
          }}
        />
      ) : null}
    </>
  );
}
