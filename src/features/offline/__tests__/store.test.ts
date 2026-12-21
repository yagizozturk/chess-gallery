import { describe, expect, it } from "@jest/globals";

import { pack, solve } from "@/features/offline/__tests__/fixtures";
import { createOfflineStore } from "@/features/offline/store";
import { createMemoryStore } from "@/lib/kv-store";

// The offline queue lives on the device: a store made again over the same storage (the app closed and
// opened) has the same queue, pack and notices, per player.

describe("offline store", () => {
  it("keeps the queue across launches", () => {
    const kv = createMemoryStore();
    const first = createOfflineStore(kv);
    first.setUser("user-1");
    first.enqueue(solve("A3"));
    first.enqueue(solve("A4"));
    first.setPack(pack());

    const second = createOfflineStore(kv);
    expect(second.get().queue).toEqual([]);
    second.setUser("user-1");
    expect(second.get().queue.map((a) => a.clientAttemptId)).toEqual(["client-A3", "client-A4"]);
    expect(second.get().pack?.pack_id).toBe("pack-1");
  });

  it("keeps each player's own queue", () => {
    const kv = createMemoryStore();
    const store = createOfflineStore(kv);
    store.setUser("user-1");
    store.enqueue(solve("A3"));
    store.setUser("user-2");
    expect(store.get().queue).toEqual([]);
    expect(store.get().pack).toBeNull();
    store.setUser("user-1");
    expect(store.get().queue).toHaveLength(1);
    store.setUser(null);
    expect(store.get().queue).toEqual([]);
  });

  it("queues an attempt once and takes the synced ones out", () => {
    const kv = createMemoryStore();
    const store = createOfflineStore(kv);
    store.setUser("user-1");
    store.enqueue(solve("A3"));
    store.enqueue(solve("A3"));
    store.enqueue(solve("A4"));
    expect(store.get().queue).toHaveLength(2);
    store.remove(["client-A3"]);
    expect(store.get().queue.map((a) => a.chapterId)).toEqual(["A4"]);
    expect(createOfflineStore(kv).get().queue).toEqual([]);
    const again = createOfflineStore(kv);
    again.setUser("user-1");
    expect(again.get().queue.map((a) => a.chapterId)).toEqual(["A4"]);
  });

  it("writes nothing without a player", () => {
    const kv = createMemoryStore();
    const store = createOfflineStore(kv);
    store.enqueue(solve("A3"));
    store.setPack(pack());
    expect(kv.keys()).toEqual([]);
  });

  it("tells a step played on another device once, even after a relaunch", () => {
    const kv = createMemoryStore();
    const store = createOfflineStore(kv);
    store.setUser("user-1");
    store.addPlayedElsewhere(2);
    const relaunched = createOfflineStore(kv);
    relaunched.setUser("user-1");
    expect(relaunched.takePlayedElsewhere()).toBe(2);
    expect(relaunched.takePlayedElsewhere()).toBe(0);
  });

  it("tells its listeners", () => {
    const store = createOfflineStore(createMemoryStore());
    let calls = 0;
    const off = store.subscribe(() => calls++);
    store.setUser("user-1");
    store.enqueue(solve("A3"));
    off();
    store.remove(["client-A3"]);
    expect(calls).toBe(2);
  });
});
