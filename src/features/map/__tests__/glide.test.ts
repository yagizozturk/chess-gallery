import { describe, expect, it } from "@jest/globals";

import { glideDuration, MAX_GLIDE_MS, MIN_GLIDE_MS } from "@/features/map/glide";

describe("glideDuration", () => {
  it("takes a moment even for a near step", () => {
    expect(glideDuration(100)).toBe(MIN_GLIDE_MS);
  });

  it("grows with the distance, the same either way", () => {
    expect(glideDuration(2000)).toBe(800);
    expect(glideDuration(-2000)).toBe(800);
  });

  it("does not drag on for a far step", () => {
    expect(glideDuration(20000)).toBe(MAX_GLIDE_MS);
  });
});
