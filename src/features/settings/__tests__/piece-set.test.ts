import { describe, expect, it, jest } from "@jest/globals";

jest.mock("@react-native-async-storage/async-storage", () =>
  require("@react-native-async-storage/async-storage/jest/async-storage-mock"),
);

import { pieceSets } from "@/features/puzzle/board/piece-sets";
import { DEFAULT_PIECE_SET, pieceSetFor } from "@/features/settings/piece-set-setting";
import { en } from "@/i18n/en";
import { tr } from "@/i18n/tr";

describe("piece sets", () => {
  it("has three sets with unique ids, the default first", () => {
    expect(pieceSets.map((set) => set.id)).toEqual(["raphael", "michelangelo", "leonardoDaVinci"]);
    expect(pieceSets[0].id).toBe(DEFAULT_PIECE_SET);
  });

  it("gives every set a name and all twelve pieces", () => {
    for (const set of pieceSets) {
      expect(en.settings.pieceSets[set.id]).toBeTruthy();
      expect(tr.settings.pieceSets[set.id]).toBeTruthy();
      for (const color of ["w", "b"] as const) {
        for (const type of ["k", "q", "r", "b", "n", "p"] as const) {
          expect(set.images[color][type]).toBeTruthy();
        }
      }
    }
  });

  it("falls back to the default for an unknown or missing id", () => {
    expect(pieceSetFor("michelangelo").id).toBe("michelangelo");
    expect(pieceSetFor("cases-2d").id).toBe(DEFAULT_PIECE_SET);
    expect(pieceSetFor(null).id).toBe(DEFAULT_PIECE_SET);
  });
});
