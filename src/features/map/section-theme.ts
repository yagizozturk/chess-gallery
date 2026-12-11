import { sectionPalettes } from "@/theme";

export type SectionTheme = {
  /** Behind the section's steps. */
  background: string;
  /** Header band and playable steps. Light text on it. */
  accent: string;
  /** Edges, and text on the background. */
  accentDark: string;
};

/** Colours of the section at this position on the map (0-based). */
export function sectionTheme(index: number): SectionTheme {
  return sectionPalettes[index % sectionPalettes.length]!;
}
