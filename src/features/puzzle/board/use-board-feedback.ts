import { type AudioPlayer, useAudioPlayer } from "expo-audio";
import * as Haptics from "expo-haptics";
import { useCallback, useMemo } from "react";

import { useSoundEnabled } from "@/features/settings/sound-setting";

// Sound and touch feedback for the board (adapted from ChessVolt mobile's use-board-feedback; the
// sound files come from there too). Sounds follow the Settings switch; haptics always play. With the
// board effects on, the move haptics come with the effects instead, at the moment they hit
// (moveHaptics: false, specs/019-board-effects); the hint keeps its own.

const SOUNDS = {
  move: { source: require("../../../../assets/audio/move-correct.mp3"), volume: 0.45 },
  correct: { source: require("../../../../assets/audio/move-correct.mp3"), volume: 1 },
  wrong: { source: require("../../../../assets/audio/move-wrong.mp3"), volume: 0.5 },
  hint: { source: require("../../../../assets/audio/hint.mp3"), volume: 0.8 },
  solved: { source: require("../../../../assets/audio/solved.mp3"), volume: 0.9 },
} as const;

function replay(player: AudioPlayer, volume: number) {
  // A late timer (reply animation, wrong-move reset) can fire after the screen closed and the
  // player was released: a missed sound is fine, a crash is not.
  try {
    player.volume = volume;
    player.seekTo(0).then(() => player.play()).catch(() => undefined);
  } catch {
    // released
  }
}

function haptic(action: () => Promise<void>) {
  action().catch(() => undefined);
}

export function useBoardFeedback({ moveHaptics = true }: { moveHaptics?: boolean } = {}) {
  const soundOn = useSoundEnabled();
  const move = useAudioPlayer(SOUNDS.move.source);
  const correct = useAudioPlayer(SOUNDS.correct.source);
  const wrong = useAudioPlayer(SOUNDS.wrong.source);
  const hint = useAudioPlayer(SOUNDS.hint.source);
  const solved = useAudioPlayer(SOUNDS.solved.source);

  const play = useCallback(
    (player: AudioPlayer, volume: number) => {
      if (soundOn) replay(player, volume);
    },
    [soundOn],
  );

  return useMemo(
    () => ({
      /** The other side moved (setup move, reply). */
      opponentMoved: () => play(move, SOUNDS.move.volume),
      correct: () => {
        play(correct, SOUNDS.correct.volume);
        if (moveHaptics) haptic(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light));
      },
      wrong: () => {
        play(wrong, SOUNDS.wrong.volume);
        if (moveHaptics) haptic(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error));
      },
      hint: () => {
        play(hint, SOUNDS.hint.volume);
        haptic(() => Haptics.selectionAsync());
      },
      solved: () => {
        play(solved, SOUNDS.solved.volume);
        if (moveHaptics) haptic(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success));
      },
    }),
    [correct, hint, move, moveHaptics, play, solved, wrong],
  );
}

export type BoardFeedback = ReturnType<typeof useBoardFeedback>;
