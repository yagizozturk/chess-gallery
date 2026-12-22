import { setAudioModeAsync } from "expo-audio";

// How the app's sounds sit with the phone (specs/031-character-voice): quiet when the iPhone's silent
// switch is on (iOS' ambient category; on Android, when the ringer is silent), and mixed with what
// another app plays, so the player's music never stops. Set once at launch, for every sound.
export function setUpAudioSession() {
  setAudioModeAsync({ playsInSilentMode: false, interruptionMode: "mixWithOthers", shouldPlayInBackground: false }).catch(() => undefined);
}
