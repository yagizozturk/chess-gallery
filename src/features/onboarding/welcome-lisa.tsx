import { Fit, RiveView, useRiveFile, useRiveTrigger, useViewModelInstance } from "@rive-app/react-native";
import { Image } from "expo-image";
import { useEffect, useState } from "react";
import { type StyleProp, StyleSheet, View, type ViewStyle } from "react-native";
import { useReducedMotion } from "react-native-reanimated";

// =================================================================================================
// Lisa on the welcome screen (assets/rive/monalisa.riv, made in rive/monalisa): she breathes and
// blinks on her own and plays her knight once, a moment after the screen opens. The still picture
// (assets/splash/lisa.png, the same drawing) shows instead while the file loads, if it fails to
// play, and with Reduce Motion on.
// =================================================================================================

const LISA_FILE = require("../../../assets/rive/monalisa.riv") as number;
const LISA_STILL = require("../../../assets/splash/lisa.png");

/**
 * From her file being on screen to her move. A file published on Rive's Free plan first plays Rive's
 * own splash screen, about 2.3 s (135 frames): the move waits for that and a moment more.
 */
export const PLAY_AFTER_MS = 3000;

type WelcomeLisaProps = {
  /** The box she is drawn in; she keeps her own ratio inside it. */
  style: StyleProp<ViewStyle>;
};

export function WelcomeLisa({ style }: WelcomeLisaProps) {
  const still = useReducedMotion();
  const [failed, setFailed] = useState(false);
  return (
    <View style={style} accessible={false} importantForAccessibility="no-hide-descendants">
      {still || failed ? <StillLisa /> : <MovingLisa onFail={() => setFailed(true)} />}
    </View>
  );
}

function StillLisa() {
  return <Image source={LISA_STILL} style={StyleSheet.absoluteFill} contentFit="contain" accessible={false} />;
}

function MovingLisa({ onFail }: { onFail: () => void }) {
  const { riveFile } = useRiveFile(LISA_FILE);
  const { instance } = useViewModelInstance(riveFile, { async: true });
  const play = useRiveTrigger("play", instance).trigger;
  const ready = Boolean(riveFile && instance);

  // One move. The file ignores `play` while she moves, and a second one would take the knight back.
  useEffect(() => {
    if (!ready) return;
    const timer = setTimeout(play, PLAY_AFTER_MS);
    return () => clearTimeout(timer);
  }, [ready, play]);

  // Drawn once her own instance is there, so the view binds it from the start.
  if (!riveFile || !instance) return <StillLisa />;
  return (
    <RiveView
      file={riveFile}
      dataBind={instance}
      autoPlay
      fit={Fit.Contain}
      style={StyleSheet.absoluteFill}
      onError={(error) => {
        if (__DEV__) console.warn("Lisa:", error.message);
        onFail();
      }}
    />
  );
}
