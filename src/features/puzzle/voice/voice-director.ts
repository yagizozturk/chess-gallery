import { FINISH_GROUPS, type VoiceGroup, type VoiceLine, type VoiceRules, VOICE_GROUPS, VOICE_RULES } from "@/features/puzzle/voice/voiceConfig";

// =================================================================================================
// When the Master speaks and what he says (specs/031-character-voice). Plain logic: the moments of a
// puzzle come in with the time, a line (or nothing) comes out; the randomness, the clock and what is
// remembered across puzzles are given from outside, so the tests fix them. The numbers are in
// voiceConfig.ts. The rules:
//   - a moment other than the end speaks only when no line is playing, 8 s after the last one ended,
//     while the puzzle still has a line for it (3 in all, 1 kept for the end), and then by its chance;
//     a moment that cannot speak is dropped, never queued;
//   - the end speaks once at most: a checkmate, else a streak milestone, else maybe "solved"; it needs
//     no silence and cuts a playing line short;
//   - in a group the line is picked at random, never the one that group said last.
// =================================================================================================

export type VoiceCue = {
  group: VoiceGroup;
  line: VoiceLine;
  /** Cut what is playing (the end's line). The others come only when nothing plays. */
  interrupt: boolean;
  /** Wait this long before it starts (voiceConfig's startDelayMs). */
  delayMs: number;
};

/** What lasts across puzzles while the app is open. */
export type VoiceMemory = {
  /** Each group's last line, so it does not come twice in a row. */
  lastLine: Partial<Record<VoiceGroup, string>>;
  /** The first puzzle since the app was opened has had its turn (its turn line is certain). */
  firstTurnDone: boolean;
};

export function createVoiceMemory(): VoiceMemory {
  return { lastLine: {}, firstTurnDone: false };
}

/** The app's memory: one for the app's life. */
export const appVoiceMemory = createVoiceMemory();

type DirectorOptions = {
  /** In [0, 1), like Math.random. */
  random?: () => number;
  memory?: VoiceMemory;
  rules?: VoiceRules;
  groups?: Record<VoiceGroup, readonly VoiceLine[]>;
};

export type VoiceDirector = ReturnType<typeof createVoiceDirector>;

/** One puzzle's voice. Every moment takes the time now (ms). */
export function createVoiceDirector({
  random = Math.random,
  memory = appVoiceMemory,
  rules = VOICE_RULES,
  groups = VOICE_GROUPS,
}: DirectorOptions = {}) {
  /** Lines before the end in this puzzle. */
  let spoken = 0;
  let idleSpoken = 0;
  let wrongMoves = 0;
  let finished = false;
  /** A line is (about to be) playing until then, unless it is said to end earlier. */
  let busyUntil: number | null = null;
  let lastEndedAt: number | null = null;

  /** A line past its fallback time counts as over then. */
  const settle = (now: number) => {
    if (busyUntil !== null && now >= busyUntil) {
      lastEndedAt = busyUntil;
      busyUntil = null;
    }
  };

  const pick = (group: VoiceGroup): VoiceLine | null => {
    const all = groups[group];
    if (all.length === 0) return null;
    const last = memory.lastLine[group];
    const choices = all.length > 1 ? all.filter((line) => line.id !== last) : all;
    const index = Math.min(choices.length - 1, Math.floor(random() * choices.length));
    return choices[index] ?? null;
  };

  const say = (group: VoiceGroup, now: number, interrupt: boolean): VoiceCue | null => {
    const line = pick(group);
    if (!line) return null;
    memory.lastLine[group] = line.id;
    const delayMs = rules.startDelayMs[group];
    busyUntil = now + delayMs + rules.lineFallbackMs;
    return { group, line, interrupt, delayMs };
  };

  /** May a moment other than the end speak now? (Before its chance is drawn.) */
  const free = (now: number): boolean => {
    settle(now);
    if (finished || busyUntil !== null) return false;
    if (lastEndedAt !== null && now - lastEndedAt < rules.minGapMs) return false;
    return spoken < rules.maxLinesPerPuzzle - rules.reservedForFinish;
  };

  /** A moment other than the end, with its chance. */
  const maybe = (group: VoiceGroup, chance: number, now: number): VoiceCue | null => {
    if (!free(now)) return null;
    if (random() >= chance) return null;
    const cue = say(group, now, false);
    if (cue) spoken++;
    return cue;
  };

  return {
    /** The setup move is played and the player's turn starts, playing `side`. */
    turnStarted(side: "w" | "b", now: number): VoiceCue | null {
      const first = !memory.firstTurnDone;
      memory.firstTurnDone = true;
      return maybe(side === "w" ? "white" : "black", first ? rules.chance.firstTurn : rules.chance.turn, now);
    },

    /** A right move that does not end the puzzle. */
    correctMove(now: number): VoiceCue | null {
      return maybe("correct", rules.chance.correct, now);
    },

    /** Only the puzzle's first wrong move may speak. */
    wrongMove(now: number): VoiceCue | null {
      wrongMoves++;
      if (wrongMoves > 1) return null;
      return maybe("wrong", rules.chance.firstWrong, now);
    },

    hintUsed(now: number): VoiceCue | null {
      return maybe("hint", rules.chance.hint, now);
    },

    /** No move for `idleMs` on the player's turn. At most `maxIdlePerPuzzle` times a puzzle. */
    idle(now: number): VoiceCue | null {
      if (idleSpoken >= rules.maxIdlePerPuzzle) return null;
      const cue = maybe("idle", rules.chance.idle, now);
      if (cue) idleSpoken++;
      return cue;
    },

    /**
     * The puzzle is solved. `mate`: the last position is checkmate; `streak`: the clean streak this
     * solve reaches (null when it reaches none). Once a puzzle.
     */
    finished({ mate, streak }: { mate: boolean; streak: number | null }, now: number): VoiceCue | null {
      if (finished) return null;
      finished = true;
      settle(now);
      const group: VoiceGroup | null = mate
        ? random() < rules.chance.mate ? "mate" : null
        : streak !== null && rules.streakThresholds.includes(streak)
          ? random() < rules.chance.streak ? "streak" : null
          : random() < rules.chance.solved ? "solved" : null;
      if (!group) return null;
      return say(group, now, true);
    },

    /** The line playing has ended (or was stopped, or never started). */
    lineEnded(now: number): void {
      if (busyUntil === null) return;
      busyUntil = null;
      lastEndedAt = now;
    },
  };
}

/** True for the groups that end a puzzle. */
export function isFinishGroup(group: VoiceGroup): boolean {
  return FINISH_GROUPS.includes(group);
}

/**
 * The clean streak after this solve, as the server will count it: a step played again does not change
 * it, a solve with a wrong move or a hint ends it (null: no streak to celebrate).
 */
export function streakAfterSolve({ before, clean, replay }: { before: number; clean: boolean; replay: boolean }): number | null {
  if (replay || !clean) return null;
  return before + 1;
}

/**
 * The idle wait on the player's turn, in time the app is in the foreground: it stops while the app is in
 * the background and goes on when it is back.
 */
export function createIdleClock(waitMs: number) {
  /** Foreground time already waited before the current run. */
  let waited = 0;
  /** When the current run started; null while paused or stopped. */
  let runningSince: number | null = null;
  let on = false;

  return {
    /** A new wait from zero (a new turn). */
    start(now: number) {
      on = true;
      waited = 0;
      runningSince = now;
    },
    stop() {
      on = false;
      waited = 0;
      runningSince = null;
    },
    pause(now: number) {
      if (!on || runningSince === null) return;
      waited += now - runningSince;
      runningSince = null;
    },
    resume(now: number) {
      if (!on || runningSince !== null) return;
      runningSince = now;
    },
    /** Time left of the wait; null when it is not running (stopped or paused). */
    remaining(now: number): number | null {
      if (!on || runningSince === null) return null;
      return Math.max(0, waitMs - waited - (now - runningSince));
    },
  };
}

/** What the voice watches on the puzzle screen (from the engine). */
export type VoiceWatch = {
  /** The engine's phase; null before the puzzle is there (and while it starts over). */
  phase: "setup" | "player" | "opponent" | "solved" | null;
  /** The side the player plays. */
  side: "w" | "b";
  correct: number;
  wrong: number;
  hints: number;
};

export type VoiceMoment = { kind: "turn"; side: "w" | "b" } | { kind: "correct" } | { kind: "wrong" } | { kind: "hint" } | { kind: "finished" };

/**
 * The moments from one look at the engine to the next: the player's first turn (after the setup move,
 * or at once in a puzzle without one), a right move that does not end it, a wrong move, a hint, the solve.
 */
export function momentsBetween(before: VoiceWatch, now: VoiceWatch): VoiceMoment[] {
  const moments: VoiceMoment[] = [];
  const fresh = now.correct === 0 && now.wrong === 0 && now.hints === 0;
  if (now.phase === "player" && (before.phase === "setup" || before.phase === null) && fresh) moments.push({ kind: "turn", side: now.side });
  if (now.hints > before.hints) moments.push({ kind: "hint" });
  if (now.wrong > before.wrong) moments.push({ kind: "wrong" });
  if (now.phase === "solved" && before.phase !== "solved") moments.push({ kind: "finished" });
  else if (now.correct > before.correct) moments.push({ kind: "correct" });
  return moments;
}
