import { sectionPalettes } from "@/theme";

/** A step button's colours: its face, its sides, its icon. */
export type StepTone = { top: string; base: string; icon: string };

export type SectionTheme = {
  /** Playable steps and the top of the pedestal. */
  accent: string;
  /** Their sides, and the band at the top. White text on it. */
  accentDark: string;
  /** The band's darker bottom edge, and the text on its cream chip. */
  bandEdge: string;
  /** Solved steps: a dark tone, a light tick. */
  completed: StepTone;
  /** Steps not reached yet: the colour faded into the wall. */
  locked: StepTone;
};

/** Colours of the section at this position on the map (0-based). */
export function sectionTheme(index: number): SectionTheme {
  return sectionPalettes[index % sectionPalettes.length]!;
}
