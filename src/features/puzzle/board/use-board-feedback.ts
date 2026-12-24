import { type AudioPlayer, useAudioPlayer } from "expo-audio";
import * as Haptics from "expo-haptics";
import { useCallback, useMemo } from "react";

import type { MoveSound } from "@/features/puzzle/board/move-sound";
import { useSoundEnabled } from "@/features/settings/sound-setting";

// Sound and touch feedback for the board (adapted from ChessVolt mobile's use-board-feedback). One
// sound per moment: a move's sound is picked by move-sound.ts (a plain move sounds one way for the
// other side, another for the player's right move); a wrong move, a hint and the solving move have
// their own. Sounds follow the profile's sound switch; haptics always play. With the board effects
// on, the move haptics come with the effects instead, at the moment they hit (moveHaptics: false,
// specs/019-board-effects); the hint keeps its own.

const SOUNDS = {
  /** The other side's plain move. */
  move: require("../../../../assets/audio/hamle.wav"),
  /** The player's plain right move. */
  correct: require("../../../../assets/audio/dogru_hamle.wav"),
  capture: require("../../../../assets/audio/tas_alma.wav"),
  check: require("../../../../assets/audio/sah.wav"),
  combo: require("../../../../assets/audio/combo_x3.wav"),
  wrong: require("../../../../assets/audio/yanlis_hamle.wav"),
  hint: require("../../../../assets/audio/hint.wav"),
  /** The move that solves the puzzle (the result screen then plays bolum_zaferi). */
  solved: require("../../../../assets/audio/puzzle_confetti.wav"),
} as const;

function replay(player: AudioPlayer) {
  // A late timer (reply animation, wrong-move reset) can fire after the screen closed and the
  // player was released: a missed sound is fine, a crash is not.
  try {
    player
      .seekTo(0)
      .then(() => player.play())
      .catch(() => undefined);
  } catch {
    // released
  }
}

function haptic(action: () => Promise<void>) {
  action().catch(() => undefined);
}

export function useBoardFeedback({ moveHaptics = true }: { moveHaptics?: boolean } = {}) {
  const soundOn = useSoundEnabled();
  const move = useAudioPlayer(SOUNDS.move);
  const correct = useAudioPlayer(SOUNDS.correct);
  const capture = useAudioPlayer(SOUNDS.capture);
  const check = useAudioPlayer(SOUNDS.check);
  const combo = useAudioPlayer(SOUNDS.combo);
  const wrong = useAudioPlayer(SOUNDS.wrong);
  const hint = useAudioPlayer(SOUNDS.hint);
  const solved = useAudioPlayer(SOUNDS.solved);

  const play = useCallback(
    (player: AudioPlayer) => {
      if (soundOn) replay(player);
    },
    [soundOn],
  );

  return useMemo(() => {
    const moves: Record<MoveSound, AudioPlayer> = { move, capture, check, combo };
    return {
      /** The other side moved (setup move, reply). */
      opponentMoved: (sound: MoveSound) => play(moves[sound]),
      /** A right move of the player that does not end the puzzle. */
      correct: (sound: MoveSound) => {
        play(sound === "move" ? correct : moves[sound]);
        if (moveHaptics) haptic(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light));
      },
      wrong: () => {
        play(wrong);
        if (moveHaptics) haptic(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error));
      },
      hint: () => {
        play(hint);
        haptic(() => Haptics.selectionAsync());
      },
      /** The solving move: the victory, whatever else the move does. */
      solved: () => {
        play(solved);
        if (moveHaptics) haptic(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success));
      },
    };
  }, [capture, check, combo, correct, hint, move, moveHaptics, play, solved, wrong]);
}

export type BoardFeedback = ReturnType<typeof useBoardFeedback>;
