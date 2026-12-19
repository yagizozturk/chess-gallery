import { Fit, RiveView, useRiveFile, useRiveNumber, useRiveTrigger, useViewModelInstance } from "@rive-app/react-native";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { type StyleProp, View, type ViewStyle } from "react-native";

import {
  type MasterReaction,
  type MasterWatch,
  MOOD_VALUES,
  moodOf,
  reactionsBetween,
  SAD_MS,
  talkMs,
  THINK_AFTER_MS,
  THINK_MS,
  wentWrong,
} from "@/features/puzzle/mentor/master-cues";

// =================================================================================================
// The Master over the board (assets/rive/master.riv, made in rive/master): the puzzle's moments set
// his view model (mood, and the happy / celebrate / surprised / hint triggers); master-cues.ts says
// which moment does what. The file idles, breathes and blinks on its own.
// =================================================================================================

const MASTER_FILE = require("../../../../assets/rive/master.riv") as number;

type MasterProps = {
  watch: MasterWatch;
  /** What the bubble says now: a new line makes him talk. */
  said: string;
  style: StyleProp<ViewStyle>;
};

export function Master({ watch, said, style }: MasterProps) {
  const { riveFile } = useRiveFile(MASTER_FILE);
  const { instance } = useViewModelInstance(riveFile, { async: true });
  const mood = useRiveNumber("mood", instance);
  const triggers: Record<MasterReaction, () => void> = {
    happy: useRiveTrigger("happy", instance).trigger,
    celebrate: useRiveTrigger("celebrate", instance).trigger,
    surprised: useRiveTrigger("surprised", instance).trigger,
    hint: useRiveTrigger("hint", instance).trigger,
  };
  const triggersRef = useRef(triggers);
  useLayoutEffect(() => {
    triggersRef.current = triggers;
  });

  const [sad, raiseSad] = useFlag();
  const [talking, raiseTalking] = useFlag();
  const thinking = useThinking(watch, said);

  // A new line in the bubble: he talks for a while.
  useEffect(() => raiseTalking(talkMs(said)), [said, raiseTalking]);

  // What changed since the last moment: sad after a wrong move, a reaction for the rest.
  const lastWatch = useRef(watch);
  const reactionTimers = useRef(new Set<ReturnType<typeof setTimeout>>());
  useEffect(() => {
    const before = lastWatch.current;
    lastWatch.current = watch;
    if (wentWrong(before, watch)) raiseSad(SAD_MS);
    for (const { reaction, at } of reactionsBetween(before, watch)) {
      const timer = setTimeout(() => {
        reactionTimers.current.delete(timer);
        triggersRef.current[reaction]();
      }, at);
      reactionTimers.current.add(timer);
    }
  }, [watch, raiseSad]);
  useEffect(() => {
    const pending = reactionTimers.current;
    return () => pending.forEach(clearTimeout);
  }, []);

  const moodValue = MOOD_VALUES[moodOf({ sad, talking, thinking })];
  const setMood = mood.setValue;
  useEffect(() => {
    if (instance) setMood(moodValue);
  }, [instance, moodValue, setMood]);

  // Drawn once his own instance is there, so the view binds it from the start.
  if (!riveFile || !instance) return <View style={style} />;
  return (
    <View style={style} accessible={false} importantForAccessibility="no-hide-descendants">
      <RiveView file={riveFile} dataBind={instance} autoPlay fit={Fit.Contain} style={{ flex: 1 }} onError={onRiveError} />
    </View>
  );
}

/** The mascot is decoration: a file that fails to play leaves an empty space, not a broken screen. */
function onRiveError(error: { message: string }) {
  if (__DEV__) console.warn("Master:", error.message);
}

/** On for a while: `raise(ms)` turns it on (again) and off after `ms`. */
function useFlag(): [boolean, (ms: number) => void] {
  const [on, setOn] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);
  const raise = useRef((ms: number) => {
    if (timer.current) clearTimeout(timer.current);
    setOn(true);
    timer.current = setTimeout(() => setOn(false), ms);
  }).current;
  return [on, raise];
}

/**
 * While the player waits with nothing happening, he thinks now and then: after THINK_AFTER_MS for
 * THINK_MS, again and again. Anything that happens (a move, a hint, a new line) starts the wait over.
 */
function useThinking(watch: MasterWatch, said: string): boolean {
  const [thinking, setThinking] = useState(false);
  const waiting = watch.waiting;
  const activity = `${watch.correct}/${watch.wrong}/${watch.hints}/${said}`;
  useEffect(() => {
    setThinking(false);
    if (!waiting) return;
    let timer: ReturnType<typeof setTimeout>;
    const idle = () => {
      setThinking(false);
      timer = setTimeout(think, THINK_AFTER_MS);
    };
    const think = () => {
      setThinking(true);
      timer = setTimeout(idle, THINK_MS);
    };
    idle();
    return () => clearTimeout(timer);
  }, [waiting, activity]);
  return thinking;
}
