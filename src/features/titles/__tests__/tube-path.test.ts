import { describe, expect, it } from "@jest/globals";

import { paintPath, tubeShape } from "@/features/titles/tube-path";

const surface = (path: string) => Number(/V([\d.-]+)/.exec(path)![1]);

describe("the tube", () => {
  it("is empty at the bowl's neck and full at the top, at every size", () => {
    for (const height of [130, 220, 320]) {
      const shape = tubeShape(height);
      expect(surface(paintPath(shape, 0, 0, 0))).toBeCloseTo(shape.emptyY);
      expect(surface(paintPath(shape, 1, 0, 0))).toBeCloseTo(shape.fullY);
      expect(shape.emptyY).toBeGreaterThan(shape.fullY + 40);
      expect(shape.emptyY).toBeLessThan(shape.bowlY);
      expect(`${shape.outer}${shape.inner}`).not.toContain("NaN");
    }
  });

  it("leaves no gap over a full tube, whatever the wave", () => {
    const shape = tubeShape(220);
    const ys = [...paintPath(shape, 1, 1, 6).matchAll(/L[\d.-]+ ([\d.-]+)/g)].map((match) => Number(match[1]));
    expect(Math.max(...ys)).toBeLessThanOrEqual(shape.fullY + 0.01);
  });
});
