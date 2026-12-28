import { describe, expect, it } from "@jest/globals";

import { createPuzzleMemory } from "@/features/puzzle/puzzle-memory";
import { createMemoryStore } from "@/lib/kv-store";

describe("puzzle memory", () => {
  const kv = createMemoryStore();

  it("keeps a mistake across launches, per player", () => {
    createPuzzleMemory(() => kv).note("a", "p1", "mistake");
    const again = createPuzzleMemory(() => kv);
    expect(again.get("a", "p1")).toBe("mistake");
    expect(again.get("b", "p1")).toBeNull();
    expect(again.get(null, "p1")).toBeNull();
  });

  it("a lost puzzle stays lost until it is solved", () => {
    const memory = createPuzzleMemory(() => kv);
    memory.note("a", "p1", "lost");
    memory.note("a", "p1", "mistake");
    expect(memory.get("a", "p1")).toBe("lost");
    memory.forget("a", "p1");
    expect(memory.get("a", "p1")).toBeNull();
  });
});
