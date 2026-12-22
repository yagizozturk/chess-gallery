import { describe, expect, it } from "@jest/globals";

import descriptions from "../../../../assets/map/painting-descriptions.json";
import facts from "../../../../assets/map/painting-facts.json";
import catalog from "../../../../assets/map/paintings.json";
import { countSentences, entryProblems, FACT_LANGUAGES, factProblems } from "@/features/painting/fact-rules";

const fact = (heading: string, body: string, kind = "look") => ({ kind, heading, body });

describe("countSentences", () => {
  it("counts sentences", () => {
    expect(countSentences("One.")).toBe(1);
    expect(countSentences("One. Two!")).toBe(2);
    expect(countSentences("One? Two. Three.")).toBe(3);
    expect(countSentences("No full stop at the end")).toBe(1);
  });

  it("does not count abbreviations, initials or numbers", () => {
    expect(countSentences("Painted c. 1665 in Delft.")).toBe(1);
    expect(countSentences("J. M. W. Turner kept it. He called it his Darling.")).toBe(2);
    expect(countSentences("Gri ve Siyah Düzenleme No. 1 adını taşır.")).toBe(1);
    expect(countSentences("St. Mark stands there.")).toBe(1);
    expect(countSentences("Papa II. Julius tavanı süsletti. 18. yüzyıldan beri böyle.")).toBe(2);
  });
});

describe("factProblems", () => {
  it("takes a fact inside the limits", () => {
    expect(factProblems(fact("h".repeat(28), "b".repeat(110)))).toEqual([]);
  });

  it("finds a fact over the limits, empty or of an unknown kind", () => {
    expect(factProblems(fact("h".repeat(29), "Body."))).toHaveLength(1);
    expect(factProblems(fact("Heading", "b".repeat(111)))).toHaveLength(1);
    expect(factProblems(fact("Heading", "One. Two. Three."))).toHaveLength(1);
    expect(factProblems(fact(" ", "Body."))).toHaveLength(1);
    expect(factProblems(fact("Heading", "Body.", "trivia"))).toHaveLength(1);
    expect(factProblems(null)).toHaveLength(1);
  });
});

describe("entryProblems", () => {
  const two = [fact("A", "One."), fact("B", "Two.", "matters")];

  it("takes two or three facts in English and Turkish, or null", () => {
    expect(entryProblems({ en: two, tr: two })).toEqual([]);
    expect(entryProblems({ en: [fact("A", "One."), fact("C", "Three.", "story"), fact("B", "Two.", "matters")], tr: two })).toEqual([]);
    expect(entryProblems(null)).toEqual([]);
  });

  it("needs both languages, two or three facts, something to look at and its place in art history", () => {
    expect(entryProblems({ en: two })).toEqual(['no "tr" facts']);
    expect(entryProblems({ en: [fact("A", "One."), fact("B", "Two.", "story")], tr: two })).toEqual([
      'en: no "matters" fact (its place in art history)',
    ]);
    expect(entryProblems({ en: [fact("A", "One.", "matters")], tr: two })).toEqual(["en: 1 facts (2 to 3)", 'en: no "look" fact (something to look for in the painting)']);
    expect(entryProblems({ en: [...two, ...two], tr: two })).toEqual(["en: 4 facts (2 to 3)"]);
    expect(entryProblems({ en: [fact("A", "One.", "story"), fact("B", "Two.", "matters")], tr: two })).toEqual([
      'en: no "look" fact (something to look for in the painting)',
    ]);
    expect(entryProblems({ en: two, tr: two, english: two })).toEqual(['"english" is not a language like "en" or "tr"']);
  });
});

describe("assets/map/painting-facts.json", () => {
  const entries = Object.entries(facts as Record<string, unknown>);

  it("follows the rules for every painting", () => {
    const problems = entries.flatMap(([title, entry]) => entryProblems(entry).map((problem) => `${title}: ${problem}`));
    expect(problems).toEqual([]);
  });

  it("has every painting of the catalogue and the seed, in English and Turkish", () => {
    const titles = new Set([...catalog.map((painting) => painting.title), ...Object.keys(descriptions)]);
    const missing = [...titles].filter((title) => {
      const entry = (facts as Record<string, Record<string, unknown> | null>)[title];
      return !entry || FACT_LANGUAGES.some((language) => !entry[language]);
    });
    expect(missing).toEqual([]);
  });

  it("lists no painting twice (titles are matched case-insensitively)", () => {
    const keys = entries.map(([title]) => title.trim().toLowerCase());
    expect(new Set(keys).size).toBe(keys.length);
  });
});
