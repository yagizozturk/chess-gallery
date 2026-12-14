import { describe, expect, it } from "@jest/globals";

import { describeMove } from "@/features/puzzle/board/effects/analysis";

describe("describeMove", () => {
  it("names a quiet move with its number", () => {
    const facts = describeMove("rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1", "g1f3");
    expect(facts).toMatchObject({ from: "g1", to: "f3", piece: "n", color: "w", san: "Nf3", number: "1.", captured: null, check: null, mate: false });
  });

  it("numbers a Black move with three dots", () => {
    const facts = describeMove("rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 25", "e7e5");
    expect(facts?.number).toBe("25...");
    expect(facts?.san).toBe("e5");
  });

  it("knows what a move takes", () => {
    const facts = describeMove("4k3/8/8/3q4/8/8/8/3QK3 w - - 0 1", "d1d5");
    expect(facts?.captured).toEqual({ square: "d5", piece: "q", color: "b" });
    expect(facts?.san).toBe("Qxd5");
  });

  it("puts the pawn taken en passant behind the target square", () => {
    const facts = describeMove("4k3/8/8/3pP3/8/8/8/4K3 w - d6 0 1", "e5d6");
    expect(facts?.to).toBe("d6");
    expect(facts?.captured).toEqual({ square: "d5", piece: "p", color: "b" });
  });

  it("finds the piece giving check", () => {
    const facts = describeMove("4k3/8/8/8/8/8/8/R3K3 w - - 0 1", "a1a8");
    expect(facts?.check).toEqual({ king: "e8", attackers: ["a8"] });
    expect(facts?.mate).toBe(false);
  });

  it("finds the piece behind a discovered check, not the one that moved", () => {
    // The bishop leaves the e-file for a square that does not see the king; the rook on e1 checks.
    const facts = describeMove("4k3/8/8/8/4B3/8/8/4RK2 w - - 0 1", "e4f3");
    expect(facts?.check).toEqual({ king: "e8", attackers: ["e1"] });
  });

  it("finds both pieces of a double check", () => {
    // The knight leaves the e-file with check, the rook behind it checks too.
    const facts = describeMove("4k3/8/8/8/4N3/8/8/4RK2 w - - 0 1", "e4d6");
    expect(facts?.check?.king).toBe("e8");
    expect([...(facts?.check?.attackers ?? [])].sort()).toEqual(["d6", "e1"]);
  });

  it("knows a checkmate", () => {
    const facts = describeMove("6k1/5ppp/p7/8/8/8/8/3RR1K1 w - - 0 2", "e1e8");
    expect(facts).toMatchObject({ san: "Re8#", number: "2.", mate: true, check: { king: "g8", attackers: ["e8"] } });
  });

  it("gives nothing for an illegal move or position", () => {
    expect(describeMove("4k3/8/8/8/8/8/8/4K3 w - - 0 1", "e1e3")).toBeNull();
    expect(describeMove("not a position", "e2e4")).toBeNull();
  });
});
