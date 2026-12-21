import { Fit, RiveView, useRiveFile } from "@rive-app/react-native";
import { Image, type ImageSource } from "expo-image";
import { useEffect, useState } from "react";
import { StyleSheet, View } from "react-native";

// =================================================================================================
// The knight of the day streak screen (assets/rive/streak-knight.riv, made in rive/streak-knight):
// its burning mane waves, the tips flicker, the eye looks around and blinks, all on its own. The still
// picture (assets/streak/streak-knight.png, the same drawing) shows first, under the file, until the
// mane starts to move; it stays instead of the file if the file fails to play, and with Reduce Motion.
// =================================================================================================

const KNIGHT_FILE = require("../../../assets/rive/streak-knight.riv") as number;
const KNIGHT_STILL: ImageSource = require("../../../assets/streak/streak-knight.png");

/** The picture's height / width (600 × 668), the same for the file and the still picture. */
export const KNIGHT_ASPECT = 668 / 600;

/**
 * How long the still picture stays under the file. The Rive view draws nothing for its first moment,
 * and the file holds the drawn pose for its first 1.1 s (the `Dur` states in rive/streak-knight), so
 * the picture has to go before that: after it the mane would wave over a still copy of itself.
 */
const STILL_MS = 1000;

type StreakKnightProps = {
  width: number;
  /** The still picture only (Reduce Motion). */
  still: boolean;
};

export function StreakKnight({ width, still }: StreakKnightProps) {
  const [failed, setFailed] = useState(false);
  return (
    <View style={{ width, height: Math.round(width * KNIGHT_ASPECT) }}>
      {still || failed ? <StillKnight /> : <MovingKnight onFail={() => setFailed(true)} />}
    </View>
  );
}

function StillKnight() {
  return <Image source={KNIGHT_STILL} style={StyleSheet.absoluteFill} contentFit="contain" accessible={false} />;
}

function MovingKnight({ onFail }: { onFail: () => void }) {
  const { riveFile } = useRiveFile(KNIGHT_FILE);
  /** The file has had its time to draw: the still picture under it goes. */
  const [drawn, setDrawn] = useState(false);

  useEffect(() => {
    if (!riveFile) return;
    const timer = setTimeout(() => setDrawn(true), STILL_MS);
    return () => clearTimeout(timer);
  }, [riveFile]);

  return (
    <>
      {drawn ? null : <StillKnight />}
      {riveFile ? (
        <RiveView
          file={riveFile}
          autoPlay
          fit={Fit.Contain}
          style={StyleSheet.absoluteFill}
          onError={(error) => {
            if (__DEV__) console.warn("Streak knight:", error.message);
            onFail();
          }}
        />
      ) : null}
    </>
  );
}
