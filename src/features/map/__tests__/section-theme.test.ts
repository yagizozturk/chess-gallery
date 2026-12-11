import { describe, expect, it } from "@jest/globals";

import { sectionTheme } from "@/features/map/section-theme";
import { sectionPalettes } from "@/theme";

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((at) => {
    const channel = parseInt(hex.slice(at, at + 2), 16) / 255;
    return channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string): number {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (light + 0.05) / (dark + 0.05);
}

describe("section themes", () => {
  it("follow map order and repeat", () => {
    expect(sectionTheme(0)).toBe(sectionPalettes[0]);
    expect(sectionTheme(1)).toBe(sectionPalettes[1]);
    expect(sectionTheme(sectionPalettes.length)).toBe(sectionPalettes[0]);
  });

  it("never give neighbouring sections the same background", () => {
    for (let i = 0; i < sectionPalettes.length * 2; i++) {
      expect(sectionTheme(i).background).not.toBe(sectionTheme(i + 1).background);
    }
  });

  it.each(sectionPalettes.map((palette) => [palette.name, palette] as const))("%s is readable", (_, palette) => {
    expect(contrast("#FFFFFF", palette.accent)).toBeGreaterThanOrEqual(4.5); // band text
    expect(contrast(palette.accentDark, palette.background)).toBeGreaterThanOrEqual(4.5); // final label
  });
});
