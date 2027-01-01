import { useAudioPlayer } from "expo-audio";
import { useCallback, useEffect, useRef, useState } from "react";
import { AppState } from "react-native";

import { useSoundEnabled } from "@/features/settings/sound-setting";
import { useVoiceEnabled } from "@/features/settings/voice-setting";
import {
  createIdleClock,
  createVoiceDirector,
  momentsBetween,
  type VoiceCue,
  type VoiceWatch,
} from "@/features/puzzle/voice/voice-director";
import { VOICE_RULES } from "@/features/puzzle/voice/voiceConfig";

// =================================================================================================
// The Master's voice on the puzzle screen (specs/031-character-voice). The puzzle's moments go to the
// director (voice-director.ts), which says what to play; this plays it on one player, so only one line
// is ever heard, and an end's line cuts the one playing. It stops when the screen goes, when the app
// goes to the background (the idle wait stops then too) and when the voice is switched off. With the
// game sounds or the character voice off nothing is played and the director hears nothing.
// =================================================================================================

type MasterVoiceInput = VoiceWatch & {
  /** The player's turn with nothing moving: the idle wait runs. */
  waiting: boolean;
  /** At the solve: the last position is checkmate. */
  mate: boolean;
  /** At the solve: the clean streak it reaches, null for none. */
  streak: number | null;
  /** The bubble says something of its own (the first puzzle's greeting): the moments pass in silence, the idle wait has not begun. */
  quiet?: boolean;
};

/** The id of the line being said (its bubble text is `voice.lines.<id>`), or null. */
export function useMasterVoice(input: MasterVoiceInput): string | null {
  const soundOn = useSoundEnabled();
  const voiceOn = useVoiceEnabled();
  const enabled = soundOn && voiceOn;
  const player = useAudioPlayer(null);
  const [director] = useState(() => createVoiceDirector());
  const [clock] = useState(() => createIdleClock(VOICE_RULES.idleMs));
  const [speaking, setSpeaking] = useState<string | null>(null);

  const enabledRef = useRef(enabled);
  const inputRef = useRef(input);
  useEffect(() => {
    enabledRef.current = enabled;
    inputRef.current = input;
  });
  const startTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const idleTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  /** The sound stops, and what waits to start does not start. */
  const stopSound = useCallback(() => {
    if (startTimer.current) clearTimeout(startTimer.current);
    startTimer.current = null;
    try {
      player.pause();
    } catch {
      // released
    }
    setSpeaking(null);
  }, [player]);

  /** Silence now, and the director knows the line is over. */
  const hush = useCallback(() => {
    stopSound();
    director.lineEnded(Date.now());
  }, [director, stopSound]);

  const play = useCallback(
    (cue: VoiceCue) => {
      // Only the end's line may come while another is (about to be) playing: it cuts that one.
      if (cue.interrupt) stopSound();
      if (startTimer.current) clearTimeout(startTimer.current);
      startTimer.current = setTimeout(() => {
        startTimer.current = null;
        if (!enabledRef.current) {
          director.lineEnded(Date.now());
          return;
        }
        // A missed line is fine, a crash is not.
        try {
          player.replace(cue.line.source);
          player.play();
          setSpeaking(cue.line.id);
        } catch {
          director.lineEnded(Date.now());
          setSpeaking(null);
        }
      }, cue.delayMs);
    },
    [director, player, stopSound],
  );

  // The end of a line.
  useEffect(() => {
    const subscription = player.addListener("playbackStatusUpdate", (status) => {
      if (!status.didJustFinish) return;
      director.lineEnded(Date.now());
      setSpeaking(null);
    });
    return () => subscription.remove();
  }, [director, player]);

  // The puzzle's moments, from one look to the next.
  const lastWatch = useRef<VoiceWatch>(input);
  const { phase, side, correct, wrong, hints } = input;
  useEffect(() => {
    const before = lastWatch.current;
    const now: VoiceWatch = { phase, side, correct, wrong, hints };
    lastWatch.current = now;
    if (!enabledRef.current || inputRef.current.quiet) return;
    for (const moment of momentsBetween(before, now)) {
      const at = Date.now();
      const cue = (() => {
        switch (moment.kind) {
          case "turn":
            return director.turnStarted(moment.side, at);
          case "correct":
            return director.correctMove(at);
          case "wrong":
            return director.wrongMove(at);
          case "hint":
            return director.hintUsed(at);
          case "finished":
            return director.finished({ mate: inputRef.current.mate, streak: inputRef.current.streak }, at);
        }
      })();
      if (cue) play(cue);
    }
  }, [phase, side, correct, wrong, hints, director, play]);

  /** The idle line when the wait is over (in foreground time). */
  const armIdle = useCallback(() => {
    if (idleTimer.current) clearTimeout(idleTimer.current);
    idleTimer.current = null;
    const left = clock.remaining(Date.now());
    if (left === null) return;
    idleTimer.current = setTimeout(() => {
      idleTimer.current = null;
      clock.stop();
      if (!enabledRef.current) return;
      const cue = director.idle(Date.now());
      if (cue) play(cue);
    }, left);
  }, [clock, director, play]);

  // Each time the player's turn is free again, the wait starts from zero.
  const waiting = input.waiting && enabled && !input.quiet;
  useEffect(() => {
    if (waiting) {
      clock.start(Date.now());
      armIdle();
    } else {
      clock.stop();
      if (idleTimer.current) clearTimeout(idleTimer.current);
      idleTimer.current = null;
    }
  }, [waiting, armIdle, clock]);

  // The background: quiet, and the wait stops until the app is back.
  useEffect(() => {
    const subscription = AppState.addEventListener("change", (next) => {
      if (next === "active") {
        clock.resume(Date.now());
        armIdle();
        return;
      }
      clock.pause(Date.now());
      if (idleTimer.current) clearTimeout(idleTimer.current);
      idleTimer.current = null;
      hush();
    });
    return () => subscription.remove();
  }, [armIdle, clock, hush]);

  // Switched off: quiet at once.
  useEffect(() => {
    if (!enabled) hush();
  }, [enabled, hush]);

  // The screen goes: nothing left to start (the player itself is released with the screen).
  useEffect(
    () => () => {
      if (startTimer.current) clearTimeout(startTimer.current);
      if (idleTimer.current) clearTimeout(idleTimer.current);
      try {
        player.pause();
      } catch {
        // released
      }
    },
    [player],
  );

  return enabled ? speaking : null;
}
