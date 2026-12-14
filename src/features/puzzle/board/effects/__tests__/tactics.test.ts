import { describe, expect, it } from "@jest/globals";

import { describeMove } from "@/features/puzzle/board/effects/analysis";
import { type Tactics, tacticsOf } from "@/features/puzzle/board/effects/tactics";

// What a move does to the other side: the pins and loose pieces it creates, its forks and skewers.

function tactics(fen: string, uci: string): Tactics {
  const facts = describeMove(fen, uci);
  if (!facts) throw new Error(`not a legal move: ${uci}`);
  return tacticsOf(facts);
}

describe("pins", () => {
  it("finds the piece a move pins to its king", () => {
    // Bb5 pins the knight on d7 to the king on e8.
    expect(tactics("4k3/3n4/8/8/8/8/8/4KB2 w - - 0 1", "f1b5").pins).toEqual([{ pinned: "d7", pinner: "b5", king: "e8" }]);
  });

  it("pins along a file too", () => {
    expect(tactics("4k3/8/8/4b3/8/8/8/R6K w - - 0 1", "a1e1").pins).toEqual([{ pinned: "e5", pinner: "e1", king: "e8" }]);
  });

  it("a pin that was already there is not the move's", () => {
    expect(tactics("4k3/3n4/8/1B6/8/8/8/4K3 w - - 0 1", "e1f2").pins).toEqual([]);
  });

  it("two pieces between the king and the rook are no pin", () => {
    expect(tactics("4k3/4n3/4b3/8/8/8/8/R6K w - - 0 1", "a1e1").pins).toEqual([]);
  });

  it("a piece pinned to the mover's own king is not shown", () => {
    // Black's bishop pins White's own knight: White moving does not pin anything of Black's.
    expect(tactics("4k3/8/8/b7/8/8/3N4/4K2R w - - 0 1", "h1h2").pins).toEqual([]);
  });
});

describe("threats", () => {
  it("an undefended piece the move attacks, with the knight's L", () => {
    expect(tactics("4k3/8/8/8/r7/8/8/1N2K3 w - - 0 1", "b1c3").threats).toEqual([{ square: "a4", knight: "c3" }]);
  });

  it("not a defended piece; a loose one next to it is", () => {
    // The pawn on b5 guards the rook; nothing guards the pawn.
    expect(tactics("4k3/8/8/1p6/r7/8/8/1N2K3 w - - 0 1", "b1c3").threats).toEqual([{ square: "b5", knight: "c3" }]);
  });

  it("a piece that was already loose is not news", () => {
    expect(tactics("4k3/8/8/8/r7/8/2B5/4K3 w - - 0 1", "e1f1").threats).toEqual([]);
  });

  it("a rook's threat has no knight", () => {
    expect(tactics("4k3/8/8/4b3/8/8/8/R6K w - - 0 1", "a1e1").threats).toEqual([{ square: "e5", knight: null }]);
  });

  it("the king is never a threat: that is check", () => {
    expect(tactics("4k3/8/8/8/8/8/8/R3K3 w - - 0 1", "a1a8").threats).toEqual([]);
  });

  it("the mover's own loose pieces are not shown", () => {
    // White's king stops guarding the bishop on b5, which Black's rook attacks: White's own doing.
    expect(tactics("4k3/8/8/1B6/2K5/8/8/1r6 w - - 0 1", "c4d3").threats).toEqual([]);
  });
});

describe("forks", () => {
  it("a knight on the king and a rook", () => {
    expect(tactics("r3k3/8/8/3N4/8/8/8/4K3 w - - 0 1", "d5c7").fork).toBe(true);
  });

  it("a knight on the king and the queen", () => {
    expect(tactics("4k3/1q6/8/8/4N3/8/8/4K3 w - - 0 1", "e4d6").fork).toBe(true);
  });

  it("not when a pawn simply takes the knight", () => {
    expect(tactics("4k3/1qp5/8/8/4N3/8/8/4K3 w - - 0 1", "e4d6").fork).toBe(false);
  });

  it("not when only one piece is attacked", () => {
    expect(tactics("4k3/8/8/8/r7/8/8/1N2K3 w - - 0 1", "b1c3").fork).toBe(false);
  });
});

describe("skewers", () => {
  it("a bishop on the king with the queen behind it", () => {
    expect(tactics("6q1/8/4k3/8/8/8/8/4KB2 w - - 0 1", "f1c4").skewer).toBe(true);
  });

  it("a pin is not a skewer: the piece behind is worth more", () => {
    expect(tactics("4k3/3n4/8/8/8/8/8/4KB2 w - - 0 1", "f1b5").skewer).toBe(false);
  });

  it("not when the skewering piece can be taken for nothing", () => {
    // The queen on g8 is behind the king, but the rook on c8 takes the bishop on c4 for nothing.
    expect(tactics("2r3q1/8/4k3/8/8/8/8/4KB2 w - - 0 1", "f1c4").skewer).toBe(false);
  });
});
