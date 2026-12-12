import type { SectionDecoration } from "@/api/types";

/** The public Storage bucket the decoration files live in (supabase/migrations/*_map_decorations.sql). */
export const DECORATIONS_BUCKET = "decorations";

/**
 * What can stand beside the route, in a square box, loaded from its public URL:
 *   lottie  a Lottie JSON file. Loops while the map is open.
 *   image   a still PNG, or an animated GIF or WebP.
 * SVG files are not offered: the CSS and SMIL animations inside them do not play in React Native.
 */
export type MapDecoration = { type: "lottie" | "image"; uri: string };

/**
 * A section's decorations by bend, from the top down (the first on the right, the next on the left…),
 * from get_journey. A bend without a row is null, and rows past the section's bends are left out:
 * a 3×3 section has 2 bends, a 4×4 has 4.
 *
 * Players see them before they guess the painting: none may give it away.
 */
export function decorationsByBend(
  rows: SectionDecoration[] | undefined,
  bends: number,
  publicUrl: (path: string) => string,
): (MapDecoration | null)[] {
  const byBend: (MapDecoration | null)[] = Array.from({ length: bends }, () => null);
  for (const row of rows ?? []) {
    if (row.bend >= 0 && row.bend < bends) byBend[row.bend] = { type: row.kind, uri: publicUrl(row.path) };
  }
  return byBend;
}
