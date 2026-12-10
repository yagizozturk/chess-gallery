import { describe, expect, it } from "@jest/globals";

import { fittingLineHeight } from "@/components/line-height";
import { typography } from "@/theme";

describe("fittingLineHeight", () => {
  it("makes room for text bigger than its variant (the result screen's numbers)", () => {
    expect(fittingLineHeight(typography.body, { fontSize: 28 })).toBe(34);
  });

  it("leaves the variant's line height when the text fits", () => {
    expect(fittingLineHeight(typography.body, { fontSize: 15 })).toBeUndefined();
    expect(fittingLineHeight(typography.body, undefined)).toBeUndefined();
  });

  it("leaves a line height the style sets itself", () => {
    expect(fittingLineHeight(typography.body, { fontSize: 38, lineHeight: 42 })).toBeUndefined();
  });

  it("leaves a variant that has none", () => {
    expect(fittingLineHeight(typography.button, { fontSize: 40 })).toBeUndefined();
  });
});
