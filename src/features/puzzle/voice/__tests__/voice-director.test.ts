import { describe, expect, it } from "@jest/globals";
import {
  createIdleClock,
  createVoiceDirector,
  createVoiceMemory,
  isFinishGroup,
  momentsBetween,
  streakAfterSolve,
  type VoiceMemory,
  type VoiceWatch,
} from "@/features/puzzle/voice/voice-director";
import { VOICE_GROUPS, VOICE_RULES } from "@/features/puzzle/voice/voiceConfig";

/** Random numbers from a list, then `rest` forever. */
function sequence(values: number[], rest = 0): () => number {
  let i = 0;
  return () => (i < values.length ? values[i++]! : rest);
}

/** A director on a fixed random number and a fresh memory, past the first puzzle. */
function director(random: () => number = () => 0, memory: VoiceMemory = { ...createVoiceMemory(), firstTurnDone: true }) {
  return createVoiceDirector({ random, memory });
}

const GAP = VOICE_RULES.minGapMs;
const CHANCE = VOICE_RULES.chance;

describe("voice director: the moments", () => {
  it("speaks the player's colour when the turn starts", () => {
    expect(director().turnStarted("w", 0)?.group).toBe("white");
    expect(director().turnStarted("b", 0)?.group).toBe("black");
  });

  it("speaks the turn by its chance, but always in the first puzzle since the app opened", () => {
    expect(director(() => CHANCE.turn - 0.01).turnStarted("w", 0)).not.toBeNull();
    expect(director(() => CHANCE.turn).turnStarted("w", 0)).toBeNull();

    const memory = createVoiceMemory();
    expect(createVoiceDirector({ random: () => 0.99, memory }).turnStarted("w", 0)).not.toBeNull();
    // The next puzzle is back to the turn's chance.
    expect(createVoiceDirector({ random: () => 0.99, memory }).turnStarted("w", 0)).toBeNull();
  });

  it("speaks a right move by its chance", () => {
    expect(director(() => CHANCE.correct - 0.01).correctMove(0)?.group).toBe("correct");
    expect(director(() => CHANCE.correct).correctMove(0)).toBeNull();
  });

  it("speaks the first wrong move always and never the later ones", () => {
    const voice = director(() => 0.99);
    expect(voice.wrongMove(0)?.group).toBe("wrong");
    voice.lineEnded(1000);
    expect(voice.wrongMove(1000 + GAP + 1)).toBeNull();
  });

  it("does not speak a later wrong move when the first one could not speak", () => {
    const voice = director();
    voice.correctMove(0); // playing
    expect(voice.wrongMove(500)).toBeNull();
    voice.lineEnded(1000);
    expect(voice.wrongMove(1000 + GAP)).toBeNull();
  });

  it("speaks a hint by its chance", () => {
    expect(director(() => CHANCE.hint - 0.01).hintUsed(0)?.group).toBe("hint");
    expect(director(() => CHANCE.hint).hintUsed(0)).toBeNull();
  });

  it("speaks idle once a puzzle", () => {
    const voice = director();
    expect(voice.idle(0)?.group).toBe("idle");
    voice.lineEnded(1000);
    expect(voice.idle(1000 + GAP)).toBeNull();
  });

  it("keeps the idle line for later when it could not speak", () => {
    const voice = director();
    voice.hintUsed(0);
    expect(voice.idle(100)).toBeNull();
    voice.lineEnded(1000);
    expect(voice.idle(1000 + GAP)?.group).toBe("idle");
  });
});

describe("voice director: the end", () => {
  it("says checkmate for a mate, before a streak", () => {
    expect(director(() => 0.99).finished({ mate: true, streak: 3 }, 0)?.group).toBe("mate");
  });

  it("says the streak at 3, 5 and 10, not between", () => {
    for (const streak of [3, 5, 10]) expect(director(() => 0.99).finished({ mate: false, streak }, 0)?.group).toBe("streak");
    for (const streak of [1, 2, 4, 6, 11]) expect(director(() => 0.99).finished({ mate: false, streak }, 0)).toBeNull();
  });

  it("says solved by its chance otherwise", () => {
    expect(director(() => CHANCE.solved - 0.01).finished({ mate: false, streak: null }, 0)?.group).toBe("solved");
    expect(director(() => CHANCE.solved).finished({ mate: false, streak: null }, 0)).toBeNull();
  });

  it("speaks once, cuts a playing line and needs no silence", () => {
    const voice = director();
    expect(voice.correctMove(0)?.interrupt).toBe(false);
    const end = voice.finished({ mate: true, streak: null }, 100);
    expect(end?.interrupt).toBe(true);
    expect(isFinishGroup(end!.group)).toBe(true);
    expect(voice.finished({ mate: true, streak: null }, 200)).toBeNull();
  });

  it("keeps quiet after the end", () => {
    const voice = director();
    voice.finished({ mate: false, streak: null }, 0);
    voice.lineEnded(2000);
    expect(voice.correctMove(2000 + GAP)).toBeNull();
    expect(voice.idle(2000 + GAP)).toBeNull();
  });
});

describe("voice director: the limits", () => {
  it("drops a line while one is playing, and does not queue it", () => {
    const voice = director();
    voice.turnStarted("w", 0);
    expect(voice.correctMove(100)).toBeNull();
    voice.lineEnded(1500);
    expect(voice.correctMove(1500 + GAP)?.group).toBe("correct");
  });

  it("keeps 8 s of silence from the end of a line", () => {
    const voice = director();
    voice.turnStarted("w", 0);
    voice.lineEnded(1500);
    expect(voice.hintUsed(1500 + GAP - 1)).toBeNull();
    expect(voice.hintUsed(1500 + GAP)?.group).toBe("hint");
  });

  it("counts a line as over after its fallback time when no end comes", () => {
    const voice = director();
    voice.turnStarted("w", 0);
    const over = VOICE_RULES.startDelayMs.white + VOICE_RULES.lineFallbackMs;
    expect(voice.correctMove(over + GAP - 1)).toBeNull();
    expect(voice.correctMove(over + GAP)?.group).toBe("correct");
  });

  it("says at most 2 lines before the end and keeps the third for it", () => {
    const voice = director();
    let now = 0;
    const next = () => {
      voice.lineEnded(now + 1000);
      now += 1000 + GAP;
    };
    expect(voice.turnStarted("w", now)).not.toBeNull();
    next();
    expect(voice.correctMove(now)).not.toBeNull();
    next();
    expect(voice.hintUsed(now)).toBeNull();
    expect(voice.idle(now)).toBeNull();
    expect(voice.finished({ mate: false, streak: 3 }, now)).not.toBeNull();
  });

  it("does not use up a line when the chance says no", () => {
    const voice = director(sequence([0.99, 0.99, 0.99], 0));
    expect(voice.correctMove(0)).toBeNull();
    expect(voice.correctMove(1)).toBeNull();
    expect(voice.hintUsed(2)).toBeNull();
    expect(voice.correctMove(3)).not.toBeNull();
    voice.lineEnded(1000);
    expect(voice.hintUsed(1000 + GAP)).not.toBeNull();
  });
});

describe("voice director: picking a line", () => {
  it("picks in the group by the random number", () => {
    const solved = VOICE_GROUPS.solved;
    const voice = director(sequence([0, 0.99]));
    // 0 for the chance, 0.99 for the pick: the last line.
    expect(voice.finished({ mate: false, streak: null }, 0)?.line.id).toBe(solved[solved.length - 1]!.id);
  });

  it("never says a group's last line again next time, across puzzles", () => {
    const memory = createVoiceMemory();
    memory.firstTurnDone = true;
    const said: string[] = [];
    for (let i = 0; i < 40; i++) {
      // The same random pick every time: without the rule it would repeat.
      const cue = createVoiceDirector({ random: () => 0, memory }).finished({ mate: true, streak: null }, 0);
      said.push(cue!.line.id);
    }
    for (let i = 1; i < said.length; i++) expect(said[i]).not.toBe(said[i - 1]);
    expect(new Set(said).size).toBe(VOICE_GROUPS.mate.length);
  });

  it("says a group's only line every time", () => {
    const memory = createVoiceMemory();
    const one = { ...VOICE_GROUPS, hint: [VOICE_GROUPS.hint[0]!] };
    const first = createVoiceDirector({ random: () => 0, memory, groups: one }).hintUsed(0);
    const second = createVoiceDirector({ random: () => 0, memory, groups: one }).hintUsed(0);
    expect(first?.line.id).toBe(second?.line.id);
  });

  it("gives the moment's delay", () => {
    expect(director().wrongMove(0)?.delayMs).toBe(VOICE_RULES.startDelayMs.wrong);
  });
});

describe("streakAfterSolve", () => {
  it("adds the clean first solve", () => {
    expect(streakAfterSolve({ before: 2, clean: true, replay: false })).toBe(3);
  });
  it("has no streak for a helped or wrong solve, or a replay", () => {
    expect(streakAfterSolve({ before: 2, clean: false, replay: false })).toBeNull();
    expect(streakAfterSolve({ before: 2, clean: true, replay: true })).toBeNull();
  });
});

describe("idle clock", () => {
  it("counts from the start of the turn", () => {
    const clock = createIdleClock(30_000);
    expect(clock.remaining(0)).toBeNull();
    clock.start(1000);
    expect(clock.remaining(11_000)).toBe(20_000);
    expect(clock.remaining(40_000)).toBe(0);
  });

  it("stops in the background and goes on after", () => {
    const clock = createIdleClock(30_000);
    clock.start(0);
    clock.pause(10_000);
    expect(clock.remaining(500_000)).toBeNull();
    clock.resume(500_000);
    expect(clock.remaining(500_000)).toBe(20_000);
    expect(clock.remaining(520_000)).toBe(0);
  });

  it("starts over on a new turn and stays off when stopped", () => {
    const clock = createIdleClock(30_000);
    clock.start(0);
    clock.start(20_000);
    expect(clock.remaining(20_000)).toBe(30_000);
    clock.stop();
    clock.resume(25_000);
    expect(clock.remaining(25_000)).toBeNull();
  });
});

describe("momentsBetween", () => {
  const at = (over: Partial<VoiceWatch>): VoiceWatch => ({ phase: "player", side: "w", correct: 0, wrong: 0, hints: 0, ...over });

  it("starts the turn after the setup move, or at once without one", () => {
    expect(momentsBetween(at({ phase: "setup" }), at({ side: "b" }))).toEqual([{ kind: "turn", side: "b" }]);
    expect(momentsBetween(at({ phase: null }), at({}))).toEqual([{ kind: "turn", side: "w" }]);
    // The turn after the other side's reply is not a start.
    expect(momentsBetween(at({ phase: "opponent", correct: 1 }), at({ correct: 1 }))).toEqual([]);
  });

  it("hears a right move, but the solving one as the end only", () => {
    expect(momentsBetween(at({}), at({ phase: "opponent", correct: 1 }))).toEqual([{ kind: "correct" }]);
    expect(momentsBetween(at({ correct: 1 }), at({ phase: "solved", correct: 2 }))).toEqual([{ kind: "finished" }]);
  });

  it("hears a wrong move and a hint", () => {
    expect(momentsBetween(at({}), at({ wrong: 1 }))).toEqual([{ kind: "wrong" }]);
    expect(momentsBetween(at({}), at({ hints: 1 }))).toEqual([{ kind: "hint" }]);
  });

  it("hears nothing when the puzzle starts over", () => {
    expect(momentsBetween(at({ correct: 2, wrong: 1 }), at({ phase: null }))).toEqual([]);
  });
});
