import { describe, expect, it } from "@jest/globals";

import { createPuzzleMemory } from "@/features/puzzle/puzzle-memory";
import { createMemoryStore, writeJson } from "@/lib/kv-store";

describe("puzzle memory", () => {
  const kv = createMemoryStore();

  it("keeps a mistake across launches, per player", () => {
    createPuzzleMemory(() => kv).note("a", "p1", { mistake: true });
    const again = createPuzzleMemory(() => kv);
    expect(again.get("a", "p1")).toEqual({ mistake: true });
    expect(again.get("b", "p1")).toEqual({});
    expect(again.get(null, "p1")).toEqual({});
  });

  it("a lost puzzle stays lost until it is solved", () => {
    const memory = createPuzzleMemory(() => kv);
    memory.note("a", "p1", { lost: true });
    memory.note("a", "p1", { mistake: true });
    expect(memory.get("a", "p1").lost).toBe(true);
    memory.forget("a", "p1");
    expect(memory.get("a", "p1")).toEqual({});
  });

  it("keeps the most hints taken, beside a mistake", () => {
    const memory = createPuzzleMemory(() => kv);
    memory.note("a", "p2", { hints: 2 });
    memory.note("a", "p2", { hints: 1 });
    memory.note("a", "p2", { mistake: true });
    expect(createPuzzleMemory(() => kv).get("a", "p2")).toEqual({ hints: 2, mistake: true });
  });

  it("an attempt given up leaves the puzzle untouched again, its own hints and mistake kept", () => {
    const memory = createPuzzleMemory(() => kv);
    memory.note("a", "p3", { touched: true, hints: 2, mistake: true, more: { given: 2, taken: 1, misses: 0 } });
    memory.gaveUp("a", "p3", true);
    expect(memory.get("a", "p3")).toEqual({ hints: 2, mistake: true, lost: true });
    // A replay given up, of a puzzle nothing is known about: still nothing.
    memory.gaveUp("a", "p4", false);
    expect(memory.get("a", "p4")).toEqual({});
  });

  it("reads what the first builds kept, one word per puzzle", () => {
    const old = createMemoryStore();
    writeJson(old, "puzzle.memory.a", { p1: "mistake", p2: "lost" });
    const memory = createPuzzleMemory(() => old);
    expect([memory.get("a", "p1"), memory.get("a", "p2")]).toEqual([{ mistake: true }, { lost: true }]);
    memory.note("a", "p1", { hints: 1 });
    expect(memory.get("a", "p1")).toEqual({ mistake: true, hints: 1 });
  });
});
