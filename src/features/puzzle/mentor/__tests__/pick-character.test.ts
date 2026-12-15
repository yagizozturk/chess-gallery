import { describe, expect, it } from "@jest/globals";

import { pickCharacterIndex } from "@/features/puzzle/mentor/pick-character";

describe("picking a character", () => {
  it("has none to pick from an empty folder", () => {
    expect(pickCharacterIndex(0, null)).toBe(-1);
  });

  it("always shows the only one", () => {
    expect(pickCharacterIndex(1, 0, () => 0.9)).toBe(0);
  });

  it("picks any of them the first time", () => {
    expect(pickCharacterIndex(3, null, () => 0)).toBe(0);
    expect(pickCharacterIndex(3, null, () => 0.99)).toBe(2);
  });

  it("never shows the same one twice in a row", () => {
    for (let last = 0; last < 4; last++) {
      for (const r of [0, 0.2, 0.5, 0.8, 0.999]) {
        const index = pickCharacterIndex(4, last, () => r);
        expect(index).not.toBe(last);
        expect(index).toBeGreaterThanOrEqual(0);
        expect(index).toBeLessThan(4);
      }
    }
  });

  it("reaches every other one", () => {
    const seen = new Set([0, 0.34, 0.67, 0.99].map((r) => pickCharacterIndex(4, 1, () => r)));
    expect([...seen].sort()).toEqual([0, 2, 3]);
  });
});
