import { describe, expect, it } from "@jest/globals";

import { artistLine, cardContent, factColor, paintingYear } from "@/features/painting/facts";
import { paintingScreenColors } from "@/theme";

// The real strings live in i18n; this stands in for them.
const t = (_key: "painting.circa", { year }: { year: string }) => `y. ${year}`;

describe("cardContent", () => {
  const facts = [
    { heading: "Who was she?", body: "A study of a face.", kind: "story" as const },
    { heading: "A trick of light", body: "Two dabs of white.", kind: "look" as const },
  ];

  it("shows the facts first", () => {
    expect(cardContent({ facts, description: "Long text." })).toEqual({ kind: "facts", facts });
  });

  it("keeps a known kind, drops an unknown or missing one (the app in the stores sends none)", () => {
    const mixed = [{ heading: "A", body: "B.", kind: "trivia" }, { heading: "C", body: "D." }] as never;
    expect(cardContent({ facts: mixed })).toEqual({
      kind: "facts",
      facts: [
        { heading: "A", body: "B.", kind: null },
        { heading: "C", body: "D.", kind: null },
      ],
    });
  });

  it("falls back to the description as bullets, then to nothing", () => {
    expect(cardContent({ facts: null, description: "Long text." })).toEqual({ kind: "description", lines: ["Long text."] });
    expect(cardContent({ facts: [], description: "  Long text. " })).toEqual({ kind: "description", lines: ["Long text."] });
    expect(cardContent({ description: "• One.\n• Two.\n\n- Three." })).toEqual({ kind: "description", lines: ["One.", "Two.", "Three."] });
    expect(cardContent({ description: null })).toBeNull();
    expect(cardContent({ facts: [], description: "   " })).toBeNull();
  });

  it("keeps a malformed reply off the screen", () => {
    const broken = [{ heading: "Only a heading" }, null, { heading: " ", body: " " }, facts[0]] as never;
    expect(cardContent({ facts: broken, description: null })).toEqual({ kind: "facts", facts: [facts[0]] });
    expect(cardContent({ facts: "nope" as never, description: "Text." })).toEqual({ kind: "description", lines: ["Text."] });
  });

  it("shows at most three facts", () => {
    const many = Array.from({ length: 5 }, (_, index) => ({ heading: `H${index}`, body: "B.", kind: "look" as const }));
    expect(cardContent({ facts: many })).toMatchObject({ kind: "facts", facts: many.slice(0, 3) });
  });
});

describe("factColor", () => {
  it("is green, yellow, lilac, in turn", () => {
    const [green, yellow, lilac] = paintingScreenColors.factHeadings;
    expect([0, 1, 2, 3].map(factColor)).toEqual([green, yellow, lilac, green]);
  });
});

describe("paintingYear", () => {
  it("translates an approximate year", () => {
    expect(paintingYear("c. 1665", t)).toBe("y. 1665");
    expect(paintingYear("c. 1503–1519", t)).toBe("y. 1503–1519");
    expect(paintingYear("ca. 1817", t)).toBe("y. 1817");
  });

  it("keeps an exact year, and nothing stays nothing", () => {
    expect(paintingYear("1889", t)).toBe("1889");
    expect(paintingYear("1907–1908", t)).toBe("1907–1908");
    expect(paintingYear(null, t)).toBeNull();
    expect(paintingYear(" ", t)).toBeNull();
  });
});

describe("artistLine", () => {
  it("joins the artist and the year", () => {
    expect(artistLine("Johannes Vermeer", "c. 1665", t)).toBe("Johannes Vermeer · y. 1665");
    expect(artistLine("Rembrandt", null, t)).toBe("Rembrandt");
    expect(artistLine(undefined, "1889", t)).toBe("1889");
    expect(artistLine(undefined, null, t)).toBeNull();
  });
});
