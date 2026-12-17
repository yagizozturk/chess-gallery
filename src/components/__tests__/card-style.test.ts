import { describe, expect, it } from "@jest/globals";

import { cardFills, splitCardStyle } from "@/components/card";

describe("splitCardStyle", () => {
  it("puts the card's place in its row on the outer box and its look on the face", () => {
    // The profile's stat tiles: flex 1 on the face alone left the outer box narrow and the text with no room.
    const { outer, face } = splitCardStyle({ flex: 1, margin: 4, flexDirection: "row", padding: 8, backgroundColor: "#000" });
    expect(outer).toEqual({ flex: 1, margin: 4 });
    expect(face).toEqual({ flexDirection: "row", padding: 8, backgroundColor: "#000" });
  });

  it("leaves a style with no layout keys on the face", () => {
    expect(splitCardStyle({ borderRadius: 10, gap: 4 })).toEqual({ outer: {}, face: { borderRadius: 10, gap: 4 } });
  });
});

describe("cardFills", () => {
  it("grows the face only in a card that flexes", () => {
    expect(cardFills({ flex: 1 })).toBe(true);
    expect(cardFills({ flexGrow: 1 })).toBe(true);
    expect(cardFills({})).toBe(false);
    expect(cardFills({ width: 200, alignSelf: "center" })).toBe(false);
  });
});
