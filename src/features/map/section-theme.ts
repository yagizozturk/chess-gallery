import { sectionPalettes } from "@/theme";

export type SectionTheme = {
  /** Behind the section's steps. */
  background: string;
  /** The route, a shade darker than the background. */
  path: string;
  /** Header band and solved steps. Light text on it. */
  accent: string;
  /** Rings, edges and text on the background. */
  accentDark: string;
};

/** Colours of the section at this position on the map (0-based). */
export function sectionTheme(index: number): SectionTheme {
  return sectionPalettes[index % sectionPalettes.length]!;
}
