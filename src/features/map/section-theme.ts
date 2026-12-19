import { darkMapColors, sectionPalettes } from "@/theme";

/** A step button's colours: its face, its sides, its icon. */
export type StepTone = { top: string; base: string; icon: string };

export type SectionTheme = {
  /** Playable steps and the ring around the step to play. */
  accent: string;
  /** Their sides, and the band at the top. White text on it. */
  accentDark: string;
  /** The band's darker bottom edge, and the text on its cream chip. */
  bandEdge: string;
};

/**
 * A step's colours by state, as on Duolingo: solved and playable steps in the section's bright colour
 * (solved with a white tick, playable with its type's icon), steps not reached yet grey in every section.
 */
export function stepTone(state: "completed" | "open" | "locked", theme: SectionTheme): StepTone {
  if (state === "locked") return { top: darkMapColors.lockedStep, base: darkMapColors.lockedStepEdge, icon: darkMapColors.lockedStepIcon };
  return { top: theme.accent, base: theme.accentDark, icon: "#FFFFFF" };
}

/** Colours of the section at this position on the map (0-based). */
export function sectionTheme(index: number): SectionTheme {
  return sectionPalettes[index % sectionPalettes.length]!;
}
