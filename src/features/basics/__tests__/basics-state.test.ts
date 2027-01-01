import { describe, expect, it } from "@jest/globals";

import type { BasicsRecord } from "@/api/basics";
import { canOpenLesson, nextLesson, resolveBasics } from "@/features/basics/basics-state";
import { LESSONS } from "@/features/basics/lessons";
import type { BasicsProgress } from "@/features/basics/store";

// Who has the lessons, and how far they are (specs/038-learn-the-basics): from what the phone kept and what the
// server says.

const ids = LESSONS.map(({ id }) => id);
const progress = (overrides: Partial<BasicsProgress> = {}): BasicsProgress => ({ done: [], started: false, outcome: null, sent: false, ...overrides });
const record = (overrides: Partial<BasicsRecord> = {}): BasicsRecord => ({ outcome: null, newToChess: true, ...overrides });
const resolve = (input: Partial<Parameters<typeof resolveBasics>[0]>) =>
  resolveBasics({ progress: null, beginner: true, server: undefined, asking: false, ...input });

describe("the phone the lessons are played on", () => {
  it("is enough, with or without the server", () => {
    const active = { kind: "active", done: ["rook-1", "rook-2"] };
    const mine = progress({ done: ["rook-1", "rook-2"] });
    expect(resolve({ progress: mine, asking: true })).toEqual(active);
    expect(resolve({ progress: mine })).toEqual(active);
    expect(resolve({ progress: mine, server: record() })).toEqual(active);
    // The rating moved on (it cannot before the lessons are over, but it would change nothing).
    expect(resolve({ progress: mine, server: record({ newToChess: false }) })).toEqual(active);
  });

  it("knows the end before the server does", () => {
    expect(resolve({ progress: progress({ outcome: "skipped" }), server: record() })).toEqual({ kind: "skipped" });
    expect(resolve({ progress: progress({ done: ids, outcome: "finished" }) })).toEqual({ kind: "finished" });
  });
});

describe("the same account on a new phone", () => {
  it("waits for the server's answer", () => {
    expect(resolve({ asking: true })).toEqual({ kind: "loading" });
  });

  it("is told how the lessons ended", () => {
    expect(resolve({ server: record({ outcome: "finished" }) })).toEqual({ kind: "finished" });
    expect(resolve({ server: record({ outcome: "skipped" }) })).toEqual({ kind: "skipped" });
  });

  it("starts them over when they were not finished", () => {
    expect(resolve({ server: record() })).toEqual({ kind: "active", done: [] });
  });

  it("finished elsewhere wins over what this phone kept", () => {
    const here = progress({ done: ["rook-1"] });
    expect(resolve({ progress: here, server: record({ outcome: "finished" }) })).toEqual({ kind: "finished" });
    expect(resolve({ progress: progress({ outcome: "skipped" }), server: record({ outcome: "finished" }) })).toEqual({ kind: "finished" });
  });
});

describe("the other five levels", () => {
  it("never have the lessons, whatever the phone or the server says", () => {
    for (const mine of [null, progress(), progress({ done: ids, outcome: "finished" })]) {
      for (const server of [undefined, record(), record({ outcome: "finished" })]) {
        expect(resolve({ beginner: false, progress: mine, server })).toEqual({ kind: "none" });
      }
    }
  });

  it("a beginner who knows the moves has none", () => {
    expect(resolve({ server: record({ newToChess: false }) })).toEqual({ kind: "none" });
    // No answer (offline, an error): the map as it always was.
    expect(resolve({})).toEqual({ kind: "none" });
  });
});

describe("which lessons can be opened", () => {
  it("the next one and the ones done", () => {
    const state = { kind: "active", done: ["rook-1", "rook-2"] } as const;
    expect(nextLesson(state.done)?.id).toBe("rook-3");
    expect(ids.filter((id) => canOpenLesson(state, id))).toEqual(["rook-1", "rook-2", "rook-3"]);
    expect(ids.filter((id) => canOpenLesson({ kind: "active", done: [] }, id))).toEqual(["rook-1"]);
  });

  it("all of them once they are finished, none for everybody else", () => {
    expect(nextLesson(ids)).toBeNull();
    expect(ids.every((id) => canOpenLesson({ kind: "finished" }, id))).toBe(true);
    for (const kind of ["none", "skipped", "loading"] as const) expect(ids.some((id) => canOpenLesson({ kind }, id))).toBe(false);
  });
});
