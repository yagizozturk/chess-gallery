import { describe, expect, it } from "@jest/globals";

import { en } from "@/i18n/en";
import { tr } from "@/i18n/tr";
import { shareGrid, shareMessage } from "@/features/share/share-text";

// The words that go with the share card (specs/029-growth-basics, FR-015).

describe("share text", () => {
  it("draws the tiles row by row, open ones yellow", () => {
    expect(shareGrid(3, 4, [0, 5, 10, 11])).toBe(["🟨⬛⬛⬛", "⬛🟨⬛⬛", "⬛⬛🟨🟨"].join("\n"));
    expect(shareGrid(2, 2, [])).toBe("⬛⬛\n⬛⬛");
    expect(shareGrid(2, 2, [0, 1, 2, 3])).toBe("🟨🟨\n🟨🟨");
  });

  it("puts the headline over the grid and the link under it", () => {
    const grid = shareGrid(1, 3, [1]);
    expect(shareMessage({ headline: "Chess Gallery · Section 3 · guessed in 1/3 tiles", grid, url: "https://apps.apple.com/app/id1" })).toBe(
      "Chess Gallery · Section 3 · guessed in 1/3 tiles\n⬛🟨⬛\nhttps://apps.apple.com/app/id1",
    );
    expect(shareMessage({ headline: "Chess Gallery", grid, url: null })).toBe("Chess Gallery\n⬛🟨⬛");
  });

  it("never names the painting in the text", () => {
    for (const strings of [en, tr]) {
      for (const text of [strings.share.textGuess, strings.share.textComplete_one, strings.share.textComplete_other]) {
        expect(text).not.toMatch(/title|painting|artist/);
        expect(text.startsWith("Chess Gallery · ")).toBe(true);
      }
    }
  });
});
