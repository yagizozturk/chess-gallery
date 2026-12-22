/**
 * The rules a painting's facts follow (specs/032-painting-screens), in one place: the sync script
 * (scripts/sync-painting-facts.ts) refuses a file that breaks them, and a test runs them over
 * assets/map/painting-facts.json. The database checks the lengths and the count again.
 *
 * No imports: the sync script runs this file with plain Node (tsx), outside the app.
 */

export const FACT_LIMITS = {
  heading: 28,
  body: 110,
  /** Sentences in a body. */
  sentences: 2,
  min: 2,
  max: 3,
} as const;

/** look: something to find in the painting; story and technique: how it was made; matters: its place in art history. */
export const FACT_KINDS = ["look", "story", "technique", "matters"] as const;
export type FactKind = (typeof FACT_KINDS)[number];

export type FactEntry = { kind: FactKind; heading: string; body: string };
/** One painting in painting-facts.json: facts per language, or null for none. */
export type PaintingFactsEntry = Record<string, FactEntry[]> | null;

/** The languages every painting needs. */
export const FACT_LANGUAGES = ["en", "tr"] as const;

const LOCALE = /^[a-z]{2}(-[A-Z]{2})?$/;
// Dots that end no sentence: abbreviations ("c. 1665", "St. Mark", "No. 1"), initials and Roman
// numerals before a name ("J. M. W. Turner", "II. Julius"), Turkish ordinals ("18. yüzyıl").
const ABBREVIATION = /\b(?:c|ca|y|St|Mr|Mrs|Dr|No|vs|yy|bkz|vb|örn)\.|\b[\p{Lu}IVXLC]+\.(?=\s*\p{Lu})|\d+\.(?=\s+\p{Ll})/gu;

/** Sentences in a text: runs ending with . ! ? (or the end), abbreviations and initials not counted. */
export function countSentences(text: string): number {
  const plain = text.replace(ABBREVIATION, (match) => match.replace(/\./g, ""));
  return plain
    .split(/[.!?…]+(?:\s+|$)/u)
    .map((part) => part.trim())
    .filter(Boolean).length;
}

/** What is wrong with one fact ([] = nothing). */
export function factProblems(fact: unknown): string[] {
  if (!fact || typeof fact !== "object" || Array.isArray(fact)) return ["is not { kind, heading, body }"];
  const { kind, heading, body } = fact as Record<string, unknown>;
  const problems: string[] = [];
  if (!FACT_KINDS.includes(kind as FactKind)) problems.push(`kind "${String(kind)}" is not one of ${FACT_KINDS.join(", ")}`);
  if (typeof heading !== "string" || heading.trim() === "") problems.push("the heading is empty");
  else if (heading.trim().length > FACT_LIMITS.heading) problems.push(`the heading is ${heading.trim().length} characters (at most ${FACT_LIMITS.heading})`);
  if (typeof body !== "string" || body.trim() === "") problems.push("the body is empty");
  else {
    if (body.trim().length > FACT_LIMITS.body) problems.push(`the body is ${body.trim().length} characters (at most ${FACT_LIMITS.body})`);
    if (countSentences(body) > FACT_LIMITS.sentences) problems.push(`the body has ${countSentences(body)} sentences (at most ${FACT_LIMITS.sentences})`);
  }
  return problems;
}

/** What is wrong with a painting's entry ([] = nothing). null (no facts) is fine. */
export function entryProblems(entry: unknown): string[] {
  if (entry === null) return [];
  if (!entry || typeof entry !== "object" || Array.isArray(entry)) return ['must be { "en": [...], "tr": [...] } or null'];
  const problems: string[] = [];
  const languages = entry as Record<string, unknown>;
  for (const language of FACT_LANGUAGES) {
    if (!(language in languages)) problems.push(`no "${language}" facts`);
  }
  for (const [locale, facts] of Object.entries(languages)) {
    if (!LOCALE.test(locale)) {
      problems.push(`"${locale}" is not a language like "en" or "tr"`);
      continue;
    }
    if (!Array.isArray(facts)) {
      problems.push(`${locale}: must be a list of facts`);
      continue;
    }
    if (facts.length < FACT_LIMITS.min || facts.length > FACT_LIMITS.max) {
      problems.push(`${locale}: ${facts.length} facts (${FACT_LIMITS.min} to ${FACT_LIMITS.max})`);
    }
    facts.forEach((fact, index) => {
      for (const problem of factProblems(fact)) problems.push(`${locale} fact ${index + 1}: ${problem}`);
    });
    if (facts.every((fact) => (fact as Partial<FactEntry> | null)?.kind !== "look")) {
      problems.push(`${locale}: no "look" fact (something to look for in the painting)`);
    }
    if (facts.every((fact) => (fact as Partial<FactEntry> | null)?.kind !== "matters")) {
      problems.push(`${locale}: no "matters" fact (its place in art history)`);
    }
  }
  return problems;
}
