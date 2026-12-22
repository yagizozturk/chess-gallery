import type { PaintingFact, PaintingFactKind, PaintingInfo } from "@/api/types";
import { paintingScreenColors } from "@/theme";

/**
 * What the fact card shows (specs/032): the facts, else the description as bullets (one per line; a
 * leading "•" or "-" is dropped), else nothing.
 */
export type CardContent = { kind: "facts"; facts: PaintingFact[] } | { kind: "description"; lines: string[] } | null;

const MAX_FACTS = 3;
const KINDS: readonly PaintingFactKind[] = ["look", "story", "technique", "matters"];
const BULLET = /^\s*(?:[•\-–—*]\s*)?/;

export function cardContent(painting: Pick<PaintingInfo, "facts" | "description">): CardContent {
  // The server checks the facts; this only keeps a malformed reply off the screen.
  const facts = (Array.isArray(painting.facts) ? painting.facts : [])
    .filter((fact): fact is PaintingFact => typeof fact?.heading === "string" && typeof fact.body === "string")
    .map((fact) => ({
      heading: fact.heading.trim(),
      body: fact.body.trim(),
      kind: KINDS.includes(fact.kind as PaintingFactKind) ? (fact.kind as PaintingFactKind) : null,
    }))
    .filter((fact) => fact.heading !== "" && fact.body !== "")
    .slice(0, MAX_FACTS);
  if (facts.length > 0) return { kind: "facts", facts };
  const lines = descriptionLines(painting.description);
  return lines.length > 0 ? { kind: "description", lines } : null;
}

/** The description's bullets: its lines, without their bullet marks; an old paragraph is one bullet. */
export function descriptionLines(description: string | null | undefined): string[] {
  return (description ?? "")
    .split(/\n+/)
    .map((line) => line.replace(BULLET, "").trim())
    .filter(Boolean);
}

/** A fact's colour: green, yellow, lilac, in turn. */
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
