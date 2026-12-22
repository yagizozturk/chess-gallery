import { createAudioPlayer } from "expo-audio";
import { useEffect } from "react";

import { getSoundEnabled } from "@/features/settings/sound-setting";
import { whenSplashGone } from "@/features/splash/app-splash";

// The map's opening sound (assets/audio/journey_open.wav, specs/031-character-voice): once a launch,
// when the map is first seen, after the splash has left. Coming back to the map (another tab, a puzzle)
// is quiet. Follows the game sounds switch.

const SOURCE = require("../../../assets/audio/journey_open.wav");

let played = false;

function playOnce() {
  if (played) return;
  played = true;
  if (!getSoundEnabled()) return;
  // A missed sound is fine, a crash is not.
  try {
    const player = createAudioPlayer(SOURCE);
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

/** On the map screen once its map is shown (`shown`): the opening sound, the first time in this launch. */
export function useJourneyOpenSound(shown: boolean) {
  useEffect(() => {
    if (!shown || played) return;
    return whenSplashGone(playOnce);
  }, [shown]);
}
