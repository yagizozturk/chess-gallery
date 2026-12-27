import type { FigureSide, SectionDecoration } from "@/api/types";
import type { RiveFigureId } from "@/features/map/rive-figures";

/** The public Storage bucket the decoration files live in (supabase/migrations/*_map_decorations.sql). */
export const DECORATIONS_BUCKET = "decorations";

/**
 * What can stand beside the route, in a square box:
 *   lottie  a Lottie JSON file from its public URL. Loops while the map is open.
 *   image   a still PNG, or an animated GIF or WebP, from its public URL.
 * figure: one of the figures put at random (map_figures): in a box of its own shape (aspect, height /
 * width) near the screen's edge, only in a hollow on its side, never in the sections of `notIn` (it looks
 * like their painting), and no stars of the wall around it (figures.ts). sky: a sky motif (also a
 * figure), in a hollow nothing else fills, smaller (MAX_SKY).
 *   rive    a Rive figure bundled with the app (rive-figures.ts; `rive` names it, `uri` is only a key).
 *           Always a figure, and only in sections the player has reached.
 * SVG files are not offered: the CSS and SMIL animations inside them do not play in React Native.
 */
export type MapDecoration = { type: "lottie" | "image" | "rive"; uri: string; rive?: RiveFigureId; figure?: boolean; side?: FigureSide; aspect?: number; shape?: string | null; notIn?: readonly string[]; sky?: boolean };

/**
 * A section's decorations by bend, from the top down (the first on the right, the next on the left…),
 * from get_journey. A bend without a row is null, and rows past the section's bends are left out:
 * a 3×3 section has 4 bends, a 4×4 has 7.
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
