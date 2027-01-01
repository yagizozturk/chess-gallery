import { describe, expect, it } from "@jest/globals";

import { sectionPlace, sectionTheme, stepTone } from "@/features/map/section-theme";
import { basicsColors, darkMapColors, sectionPalettes } from "@/theme";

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

  it("never give neighbouring sections the same colour", () => {
    for (let i = 0; i < sectionPalettes.length * 2; i++) {
      expect(sectionTheme(i).accent).not.toBe(sectionTheme(i + 1).accent);
    }
  });

  it.each([...sectionPalettes, basicsColors.section].map((palette) => [palette.name, palette] as const))("%s is readable", (_, palette) => {
    expect(contrast("#FFFFFF", palette.accentDark)).toBeGreaterThanOrEqual(4.5); // band text
    expect(contrast(palette.accent, darkMapColors.background)).toBeGreaterThanOrEqual(3); // steps on the wall
    expect(contrast(palette.bandEdge, darkMapColors.chip)).toBeGreaterThanOrEqual(4.5); // chip text
    expect(contrast("#FFFFFF", palette.accent)).toBeGreaterThanOrEqual(1.9); // the white tick and icons
  });

  it.each(sectionPalettes.map((palette) => [palette.name, palette] as const))("%s sets solved steps well apart from locked ones", (_, palette) => {
    const theme = sectionTheme(sectionPalettes.indexOf(palette));
    const solved = stepTone("completed", theme);
    const locked = stepTone("locked", theme);
    expect(solved.top).toBe(palette.accent);
    expect(solved.icon).toBe("#FFFFFF");
    expect(contrast(solved.top, locked.top)).toBeGreaterThanOrEqual(1.8);
  });

  it("gives the lessons a colour of their own, well apart from locked steps and from the first section", () => {
    const { accent } = basicsColors.section;
    expect(sectionPalettes.map((palette) => palette.accent as string)).not.toContain(accent);
    expect(contrast(accent, stepTone("locked", basicsColors.section).top)).toBeGreaterThanOrEqual(1.8);
  });

  it("makes locked steps grey, the same in every section, and still seen on the wall", () => {
    const locked = stepTone("locked", sectionTheme(0));
    expect(stepTone("locked", sectionTheme(3))).toEqual(locked);
    expect(contrast(locked.top, darkMapColors.background)).toBeGreaterThanOrEqual(1.5);
    expect(contrast(locked.icon, locked.top)).toBeGreaterThanOrEqual(1.3); // a faint icon, still there
  });
});

describe("sectionPlace", () => {
  const numbered = ["a", "b", "c"].map((section_id) => ({ section_id }));
  const lessons = { section_id: "basics" };

  it("numbers the sections from 1, in map order", () => {
    expect(numbered.map((_, index) => sectionPlace(numbered, index))).toEqual([
      { number: 1, theme: sectionPalettes[0] },
      { number: 2, theme: sectionPalettes[1] },
      { number: 3, theme: sectionPalettes[2] },
    ]);
  });

  it("gives the lessons no number, and the others the number and the colour they have without them", () => {
    const withLessons = [lessons, ...numbered];
    expect(sectionPlace(withLessons, 0)).toEqual({ number: null, theme: basicsColors.section });
    numbered.forEach((_, index) => expect(sectionPlace(withLessons, index + 1)).toEqual(sectionPlace(numbered, index)));
  });

  it("has an answer for a section that is not there (nothing opened yet)", () => {
    expect(sectionPlace(numbered, -1).theme).toBe(sectionPalettes[0]);
    expect(sectionPlace([lessons, ...numbered], -1).theme).toBe(sectionPalettes[0]);
  });
});
