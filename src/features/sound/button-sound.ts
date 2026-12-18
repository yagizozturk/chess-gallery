import { type AudioPlayer, createAudioPlayer } from "expo-audio";

import { getSoundEnabled } from "@/features/settings/sound-setting";

// The click of the app's buttons (Button, the back button, the map's steps, the tabs…): one player for
// the whole app, made on the first tap. Follows the profile's sound switch like the board's sounds. A
// button with a sound of its own (the hint) leaves it out; so do the taps that only close something.

const SOURCE = require("../../../assets/audio/button.wav");

let player: AudioPlayer | null = null;

export function playButtonSound() {
  if (!getSoundEnabled()) return;
  // A missed click is fine, a crash is not.
  try {
    if (!player) {
      player = createAudioPlayer(SOURCE);
      player.play();
      return;
    }
    const current = player;
    current
      .seekTo(0)
      .then(() => current.play())
      .catch(() => undefined);
  } catch {
    // no audio
  }
}

/** `onPress` with the click first; nothing when there is no `onPress`. */
export function withButtonSound<A extends unknown[]>(onPress: (...args: A) => void): (...args: A) => void;
export function withButtonSound<A extends unknown[]>(onPress: ((...args: A) => void) | null | undefined): ((...args: A) => void) | undefined;
export function withButtonSound<A extends unknown[]>(onPress: ((...args: A) => void) | null | undefined): ((...args: A) => void) | undefined {
  if (!onPress) return undefined;
  return (...args: A) => {
    playButtonSound();
    onPress(...args);
  };
}
