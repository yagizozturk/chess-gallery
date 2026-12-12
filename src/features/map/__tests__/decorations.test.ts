import { describe, expect, it } from "@jest/globals";

import { decorationsByBend } from "@/features/map/decorations";

const url = (path: string) => `https://cdn/${path}`;

describe("decorationsByBend", () => {
  it("puts each row at its bend and leaves the others empty", () => {
    const rows = [
      { bend: 2, kind: "image" as const, path: "s/2.png" },
      { bend: 0, kind: "lottie" as const, path: "s/0.json" },
    ];
    expect(decorationsByBend(rows, 4, url)).toEqual([
      { type: "lottie", uri: "https://cdn/s/0.json" },
      null,
      { type: "image", uri: "https://cdn/s/2.png" },
      null,
    ]);
  });

  it("leaves out rows past the section's bends", () => {
    expect(decorationsByBend([{ bend: 2, kind: "image", path: "s/2.png" }], 2, url)).toEqual([null, null]);
  });

  it("is all empty without rows", () => {
    expect(decorationsByBend(undefined, 2, url)).toEqual([null, null]);
  });
});
