import type { PaintingFact, PaintingInfo } from "@/api/types";
import { paintingScreenColors } from "@/theme";

/** What the fact card shows (specs/032): the facts, else the old description, else nothing. */
export type CardContent = { kind: "facts"; facts: PaintingFact[] } | { kind: "description"; text: string } | null;

const MAX_FACTS = 3;

export function cardContent(painting: Pick<PaintingInfo, "facts" | "description">): CardContent {
  // The server checks the facts; this only keeps a malformed reply off the screen.
  const facts = (Array.isArray(painting.facts) ? painting.facts : [])
    .filter((fact): fact is PaintingFact => typeof fact?.heading === "string" && typeof fact.body === "string")
    .map((fact) => ({ heading: fact.heading.trim(), body: fact.body.trim() }))
    .filter((fact) => fact.heading !== "" && fact.body !== "")
    .slice(0, MAX_FACTS);
  if (facts.length > 0) return { kind: "facts", facts };
  const text = painting.description?.trim();
  return text ? { kind: "description", text } : null;
}

/** A fact's heading colour: green, yellow, lilac, in turn. */
export function factColor(index: number): string {
  const colors = paintingScreenColors.factHeadings;
  return colors[index % colors.length]!;
}

type Translate = (key: "painting.circa", options: { year: string }) => string;

// paintings.year is written in English: "1889", "1907–1908", "c. 1665" (circa).
const CIRCA = /^(?:c\.|ca\.|circa)\s*/i;

/** The year as the player reads it: "c. 1665" in English, "y. 1665" in Turkish. */
export function paintingYear(year: string | null | undefined, t: Translate): string | null {
  const text = year?.trim();
  if (!text) return null;
  return CIRCA.test(text) ? t("painting.circa", { year: text.replace(CIRCA, "") }) : text;
}

/** "Artist · year", or whichever of the two there is. */
export function artistLine(artist: string | null | undefined, year: string | null | undefined, t: Translate): string | null {
  const parts = [artist?.trim(), paintingYear(year, t)].filter((part): part is string => !!part);
  return parts.length > 0 ? parts.join(" · ") : null;
}
