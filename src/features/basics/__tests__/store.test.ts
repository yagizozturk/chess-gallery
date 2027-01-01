import { describe, expect, it, jest } from "@jest/globals";

import { LESSONS } from "@/features/basics/lessons";
import { createBasicsStore } from "@/features/basics/store";
import { createMemoryStore } from "@/lib/kv-store";

// How far the player is in the lessons, kept on the phone (specs/038-learn-the-basics).

const ids = LESSONS.map(({ id }) => id);

describe("the lessons' progress", () => {
  it("is nothing until New to chess is chosen", () => {
    const store = createBasicsStore(createMemoryStore());
    expect(store.get("ada")).toBeNull();
    store.choose("ada");
    expect(store.get("ada")).toEqual({ done: [], started: false, outcome: null, sent: false });
  });

  it("is there after the app was closed, lesson by lesson", () => {
    const kv = createMemoryStore();
    createBasicsStore(kv).choose("ada");
    ids.forEach((id, index) => {
      // Another launch for every lesson: only what was written is known.
      const store = createBasicsStore(kv);
      expect(store.get("ada")?.done).toEqual(ids.slice(0, index));
      expect(store.complete("ada", id)).toBe(true);
    });
    expect(createBasicsStore(kv).get("ada")).toEqual({ done: ids, started: false, outcome: "finished", sent: false });
  });

  it("is written before the screens hear of it", () => {
    const kv = createMemoryStore();
    const store = createBasicsStore(kv);
    const seen: unknown[] = [];
    const stop = store.subscribe(() => seen.push(JSON.parse(kv.getString("basics.ada")!)));
    store.choose("ada");
    store.complete("ada", "rook-1");
    stop();
    store.complete("ada", "rook-2");
    expect(seen).toEqual([expect.objectContaining({ done: [] }), expect.objectContaining({ done: ["rook-1"] })]);
  });

  it("counts a lesson once, however often it is played", () => {
    const store = createBasicsStore(createMemoryStore());
    store.choose("ada");
    expect(store.complete("ada", "rook-1")).toBe(true);
    const progress = store.get("ada");
    expect(store.complete("ada", "rook-1")).toBe(false);
    expect(store.get("ada")).toBe(progress);
  });

  it("knows the first start, once", () => {
    const kv = createMemoryStore();
    const store = createBasicsStore(kv);
    store.choose("ada");
    expect(store.start("ada")).toBe(true);
    expect(store.start("ada")).toBe(false);
    expect(createBasicsStore(kv).start("ada")).toBe(false);
  });

  it("is one player's own", () => {
    const store = createBasicsStore(createMemoryStore());
    store.choose("ada");
    store.complete("ada", "rook-1");
    expect(store.get("ben")).toBeNull();
    store.choose("ben");
    expect(store.get("ben")?.done).toEqual([]);
    store.forget("ada");
    expect(store.get("ada")).toBeNull();
    expect(store.get("ben")).not.toBeNull();
  });

  it("keeps what is there when New to chess is chosen again", () => {
    const store = createBasicsStore(createMemoryStore());
    store.choose("ada");
    store.complete("ada", "rook-1");
    store.choose("ada");
    expect(store.get("ada")?.done).toEqual(["rook-1"]);
  });
});

describe("how the lessons ended", () => {
  it("skipped, and sent once the server has it", () => {
    const store = createBasicsStore(createMemoryStore());
    store.choose("ada");
    store.complete("ada", "rook-1");
    store.skip("ada");
    expect(store.get("ada")).toEqual({ done: ["rook-1"], started: false, outcome: "skipped", sent: false });
    // An answer about another outcome changes nothing.
    store.markSent("ada", "finished");
    expect(store.get("ada")?.sent).toBe(false);
    store.markSent("ada", "skipped");
    expect(store.get("ada")?.sent).toBe(true);
  });

  it("finished stays finished", () => {
    const store = createBasicsStore(createMemoryStore());
    ids.forEach((id) => store.complete("ada", id));
    store.skip("ada");
    expect(store.get("ada")?.outcome).toBe("finished");
  });

  it("finished after a skip goes to the server too", () => {
    const store = createBasicsStore(createMemoryStore());
    store.skip("ada");
    store.markSent("ada", "skipped");
    ids.forEach((id) => store.complete("ada", id));
    expect(store.get("ada")).toEqual(expect.objectContaining({ outcome: "finished", sent: false }));
  });
});

describe("a broken file on the phone", () => {
  it("is as good as none", () => {
    const kv = createMemoryStore();
    kv.set("basics.ada", "{");
    const listener = jest.fn();
    const store = createBasicsStore(kv);
    store.subscribe(listener);
    expect(store.get("ada")).toBeNull();
    expect(listener).not.toHaveBeenCalled();
  });
});
