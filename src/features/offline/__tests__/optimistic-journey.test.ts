import { describe, expect, it } from "@jest/globals";

import { journey, pack, solve } from "@/features/offline/__tests__/fixtures";
import { applyOfflineProgress } from "@/features/offline/optimistic-journey";

// The map while offline solves wait for the sync: as the server will have it after the sync.

describe("optimistic journey", () => {
  it("is the server's journey with nothing queued", () => {
    const j = journey();
    expect(applyOfflineProgress(j, pack(), [])).toBe(j);
  });

  it("opens the solved step's tile, from the pack's image", () => {
    const j = applyOfflineProgress(journey(), pack(), [solve("A3")]);
    const a = j.sections[0]!;
    expect(a.chapters.find((c) => c.chapter_id === "A3")?.completed).toBe(true);
    expect(a.tiles_open).toBe(3);
    expect(a.tiles).toContainEqual({ tile_index: 2, url: "https://x/A/v1/2.webp?token=pack" });
    expect(a.next_chapter_id).toBe("A4");
    expect(a.status).toBe("active");
    expect(a.revealed).toBe(false);
    expect(j.sections[1]!.status).toBe("locked");
    expect(j.focus_section_id).toBe("A");
  });

  it("finishes the painting and opens the next one", () => {
    const j = applyOfflineProgress(journey(), pack(), [solve("A3"), solve("A4")]);
    const [a, b, c] = j.sections;
    expect(a!.status).toBe("completed");
    expect(a!.revealed).toBe(true);
    expect(a!.can_guess).toBe(false);
    expect(a!.painting.full_image_url).toBe("https://x/A/v1/full.webp?token=pack");
    // The name waits for the sync.
    expect(a!.painting.title).toBeFalsy();
    expect(b!.status).toBe("active");
    expect(b!.next_chapter_id).toBe("B1");
    expect(c!.status).toBe("locked");
    expect(j.focus_section_id).toBe("B");
  });

  it("goes on into the next painting", () => {
    const j = applyOfflineProgress(journey(), pack(), [solve("A3"), solve("A4"), solve("B1")]);
    const b = j.sections[1]!;
    expect(b.tiles).toEqual([{ tile_index: 1, url: "https://x/B/v1/1.webp?token=pack" }]);
    expect(b.can_guess).toBe(true);
    expect(b.next_chapter_id).toBe("B2");
  });

  it("leaves out given-up attempts and solves the server already has", () => {
    const server = journey();
    server.sections[0]!.chapters[2]!.completed = true;
    server.sections[0]!.tiles_open = 3;
    server.sections[0]!.tiles.push({ tile_index: 2, url: "https://x/A/v1/2.webp?token=new" });
    const j = applyOfflineProgress(server, pack(), [solve("A3"), solve("A4", { status: "abandoned" })]);
    expect(j).toBe(server);
  });

  it("does not change the journey it is given", () => {
    const j = journey();
    applyOfflineProgress(j, pack(), [solve("A3"), solve("A4")]);
    expect(j.sections[0]!.tiles_open).toBe(2);
    expect(j.sections[1]!.status).toBe("locked");
  });
});
