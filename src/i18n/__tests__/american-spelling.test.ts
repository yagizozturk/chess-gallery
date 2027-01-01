import { describe, expect, it } from "@jest/globals";

import famousGames from "../../../assets/bonus/famous-games.json";
import openings from "../../../assets/bonus/openings.json";
import descriptions from "../../../assets/map/painting-descriptions.json";
import facts from "../../../assets/map/painting-facts.json";
import sectionNames from "../../../assets/map/section-names.json";
import { LESSONS, PIECE_MISTAKES } from "@/features/basics/lessons";
import { basicsPainting } from "@/features/basics/painting";
import { en } from "@/i18n/en";

// Every English text the player reads is in American spelling: the app's own and the hand-edited content.

/** The common British spellings, each with its endings ("colours", "neighbouring"). */
const BRITISH = new RegExp(
  `\\b(?:${[
    "\\w*(?:ard|arm|behavi|cand|clam|col|endeav|fav|ferv|flav|harb|hon|hum|lab|neighb|od|parl|rig|rum|savi?|splend|val|vap|vig)our\\w*",
    "\\w*(?:grey(?!hound)|centre|theatre|lustre|sombre|spectre|licence|defence|offence|artefact|jewellery|plough|sceptic)\\w*",
    "(?:programme|moustache|storey|cosy|whilst|amongst|learnt)s?",
    "(?:cancel|jewel|label|level|marvel|model|quarrel|signal|travel)l(?:ed|ing|ers?|ous)",
    "(?:apolog|critic|emphas|final|ideal|immortal|maxim|memor|minim|modern|organ|popular|real|recogn|revolution|special|symbol)is(?:es?|ed|ing)",
    "(?:anal|paral)ys(?:es?|ed|ing)",
  ].join("|")})\\b`,
  "gi",
);

/** Official names keep their own spelling. */
const NAMES = ["Arrangement in Grey and Black No. 1"];

const british = (text: string): string[] => NAMES.reduce((rest, name) => rest.replaceAll(name, ""), text).match(BRITISH) ?? [];

const strings = (value: unknown): string[] =>
  typeof value === "string" ? [value] : value && typeof value === "object" ? Object.values(value).flatMap(strings) : [];

/** The English side of a content file: { title: { en, tr } | null }. */
const english = (content: object): unknown[] => Object.values(content as Record<string, { en: unknown } | null>).map((entry) => entry?.en);

const TEXTS: Record<string, unknown> = {
  "src/i18n/en.ts": en,
  "src/features/basics/lessons.ts": [LESSONS, PIECE_MISTAKES],
  "src/features/basics/painting.ts": basicsPainting(true),
  "assets/map/painting-facts.json": english(facts),
  "assets/map/painting-descriptions.json": english(descriptions),
  "assets/map/section-names.json": english(sectionNames),
  "assets/bonus/famous-games.json": famousGames,
  "assets/bonus/openings.json": openings,
};

describe("American spelling", () => {
  it.each(Object.entries(TEXTS))("is in every text of %s", (_, content) => {
    const texts = strings(content);
    expect(texts.length).toBeGreaterThan(0);
    expect(texts.flatMap((text) => british(text).map((word) => `${word}: ${text}`))).toEqual([]);
  });

  it("is told apart from British spelling, and official names may keep theirs", () => {
    expect(british("The colours of a grey harbour, modelled at the centre.")).toEqual(["colours", "grey", "harbour", "modelled", "centre"]);
    expect(british("Licences: an analysed, recognised programme.")).toEqual(["Licences", "analysed", "recognised", "programme"]);
    expect(british("The colors of a gray harbor, modeled at the center: four hours, one greyhound, a surprise.")).toEqual([]);
    expect(british("Its real title is Arrangement in Grey and Black No. 1.")).toEqual([]);
  });
});
