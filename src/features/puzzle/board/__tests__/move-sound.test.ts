import { describe, expect, it } from "@jest/globals";

import { moveSound } from "@/features/puzzle/board/move-sound";

const QUIET = { fen: "4k3/8/8/8/8/8/8/R3K3 w - - 0 1", uci: "e1d1" };
const CAPTURE = { fen: "4k3/8/8/3q4/8/8/8/3QK3 w - - 0 1", uci: "d1d5" };
const CHECK = { fen: "4k3/8/8/8/8/8/8/R3K3 w - - 0 1", uci: "a1a8" };
/** Rxa8+: takes the rook and gives check. */
const CAPTURE_WITH_CHECK = { fen: "r3k3/8/8/8/8/8/8/R3K3 w - - 0 1", uci: "a1a8" };

describe("moveSound", () => {
  it("a plain move", () => {
    expect(moveSound(QUIET.fen, QUIET.uci)).toBe("move");
  });

  it("a capture over the move", () => {
    expect(moveSound(CAPTURE.fen, CAPTURE.uci)).toBe("capture");
  });

  it("a check over the move", () => {
    expect(moveSound(CHECK.fen, CHECK.uci)).toBe("check");
  });

  it("a check over a capture", () => {
    expect(moveSound(CAPTURE_WITH_CHECK.fen, CAPTURE_WITH_CHECK.uci)).toBe("check");
  });

  it("the combo from the third right move in a row, over a check and a capture", () => {
    expect(moveSound(CAPTURE_WITH_CHECK.fen, CAPTURE_WITH_CHECK.uci, 2)).toBe("check");
    expect(moveSound(CAPTURE_WITH_CHECK.fen, CAPTURE_WITH_CHECK.uci, 3)).toBe("combo");
    expect(moveSound(QUIET.fen, QUIET.uci, 3)).toBe("combo");
    expect(moveSound(QUIET.fen, QUIET.uci, 4)).toBe("combo");
  });

  it("a move it cannot read is a plain move", () => {
    expect(moveSound(QUIET.fen, "e1e5")).toBe("move");
  });
});
