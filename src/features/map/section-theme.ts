import type { JourneySection } from "@/api/types";
import { isBasics } from "@/features/basics/basics-section";
import { basicsColors, darkMapColors, sectionPalettes } from "@/theme";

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

/** Colours of the nth numbered section of the map (0-based). */
export function sectionTheme(index: number): SectionTheme {
  return sectionPalettes[index % sectionPalettes.length]!;
}

/** What the map calls a section ("Section 2"; null: it has no number), and its colours. */
export type SectionPlace = { number: number | null; theme: SectionTheme };

/**
 * The section at this position of the list (0-based). "Learn the Basics" stands before all the others
 * without a number, in a colour of its own (specs/038): they keep the number and the colour they have
 * without it.
 */
export function sectionPlace(sections: readonly Pick<JourneySection, "section_id">[], index: number): SectionPlace {
  const section = sections[index];
  if (section && isBasics(section)) return { number: null, theme: basicsColors.section };
  const first = sections[0];
  const place = Math.max(0, first && isBasics(first) ? index - 1 : index);
  return { number: place + 1, theme: sectionTheme(place) };
}
