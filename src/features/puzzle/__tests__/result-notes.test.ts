import { describe, expect, it } from "@jest/globals";

import { coinsNote } from "@/features/puzzle/result-notes";

const coins = (total: number, extra: Partial<{ final_bonus: number; full_collection: number; achievements: number }> = {}) => ({
  total,
  puzzle: total,
  final_bonus: 0,
  full_collection: 0,
  achievements: 0,
  breakdown: null,
  ...extra,
});

describe("coinsNote", () => {
  it("says 'already earned' on a replay", () => {
    expect(coinsNote({ coins: coins(0), chapter_completed: false })).toBe("noCoins");
  });

  it("says nothing on a first solve that earned no brushes", () => {
    expect(coinsNote({ coins: coins(0), chapter_completed: true })).toBeNull();
  });

  it("says nothing for the puzzle's brushes alone", () => {
    expect(coinsNote({ coins: coins(12), chapter_completed: true })).toBeNull();
  });

  it("names the bonuses", () => {
    expect(coinsNote({ coins: coins(40, { final_bonus: 30 }), chapter_completed: true })).toBe("coinsFinal");
    expect(coinsNote({ coins: coins(40, { full_collection: 30 }), chapter_completed: true })).toBe("coinsCollection");
    expect(coinsNote({ coins: coins(70, { final_bonus: 30, achievements: 30 }), chapter_completed: true })).toBe("coinsBoth");
  });
});
