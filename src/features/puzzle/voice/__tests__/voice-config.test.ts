import { describe, expect, it } from "@jest/globals";
import { VOICE_GROUPS, VOICE_RULES } from "@/features/puzzle/voice/voiceConfig";
import { en } from "@/i18n/en";
import { tr } from "@/i18n/tr";

const ALL = Object.values(VOICE_GROUPS).flat();

describe("voiceConfig", () => {
  it("has the groups the spec lists", () => {
    const counts = Object.fromEntries(Object.entries(VOICE_GROUPS).map(([group, lines]) => [group, lines.length]));
    expect(counts).toEqual({ white: 3, black: 2, correct: 5, wrong: 5, hint: 2, idle: 3, solved: 6, mate: 2, streak: 3 });
  });

  // A missing file fails here already: voiceConfig's require does not resolve (and the app does not build).
  it("names every line once, with its file", () => {
    const ids = ALL.map((line) => line.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const line of ALL) expect(line.source).toBeDefined();
  });

  it("has every line's bubble text in English and Turkish", () => {
    const enLines = en.voice.lines as Record<string, string>;
    const trLines = tr.voice.lines as Record<string, string>;
    for (const { id } of ALL) {
      expect(enLines[id]).toBeTruthy();
      expect(trLines[id]).toBeTruthy();
    }
    expect(Object.keys(enLines).sort()).toEqual(ALL.map((line) => line.id).sort());
    expect(Object.keys(trLines).sort()).toEqual(ALL.map((line) => line.id).sort());
  });

  it("keeps a line for the end", () => {
    expect(VOICE_RULES.reservedForFinish).toBeGreaterThanOrEqual(1);
    expect(VOICE_RULES.maxLinesPerPuzzle).toBe(3);
  });
});
