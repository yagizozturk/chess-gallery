import { sectionPalettes } from "@/theme";

export type SectionTheme = {
  /** Playable steps and the top of the pedestal. */
  accent: string;
  /** Their sides, and the band at the top. White text on it. */
  accentDark: string;
  /** The band's darker bottom edge, and the text on its cream chip. */
  bandEdge: string;
};

/** Colours of the section at this position on the map (0-based). */
export function sectionTheme(index: number): SectionTheme {
  return sectionPalettes[index % sectionPalettes.length]!;
}
