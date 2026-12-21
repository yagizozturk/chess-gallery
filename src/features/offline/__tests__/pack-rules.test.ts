import { describe, expect, it } from "@jest/globals";

import { journey, pack, solve } from "@/features/offline/__tests__/fixtures";
import { PACK_MAX_AGE_MS, packStep, playMode, remainingSteps, shouldRefreshPack } from "@/features/offline/pack-rules";

const NOW = new Date("2026-12-21T12:30:00Z").getTime();

describe("pack rules", () => {
  it("lists the steps left, without those solved on the server or in the queue", () => {
    const server = journey();
    expect(remainingSteps(pack(), server, []).map((s) => s.chapter_id)).toEqual(["A3", "A4", "B1", "B2"]);
    expect(remainingSteps(pack(), server, [solve("A3"), solve("A4", { status: "abandoned" })]).map((s) => s.chapter_id)).toEqual([
      "A4",
      "B1",
      "B2",
    ]);
    server.sections[0]!.chapters[2]!.completed = true;
    expect(remainingSteps(pack(), server, []).map((s) => s.chapter_id)).toEqual(["A4", "B1", "B2"]);
    expect(remainingSteps(null, server, [])).toEqual([]);
  });

  it("ends on a painting's last step", () => {
    const steps = pack().steps;
    expect(steps[steps.length - 1]!.is_final).toBe(true);
    const bySection = new Map<string, number>();
    for (const s of steps) bySection.set(s.section_id, (bySection.get(s.section_id) ?? 0) + 1);
    // A from where the player is, B whole.
    expect(Object.fromEntries(bySection)).toEqual({ A: 2, B: 2 });
  });

  it("asks for a pack when there is none, it is old, or the step to play is not in it", () => {
    expect(shouldRefreshPack(null, journey(), "A3", NOW)).toBe(true);
    expect(shouldRefreshPack(pack(), journey(), "A3", NOW)).toBe(false);
    const old = new Date(NOW - PACK_MAX_AGE_MS - 1000).toISOString();
    expect(shouldRefreshPack(pack({ created_at: old }), journey(), "A3", NOW)).toBe(true);
    expect(shouldRefreshPack(pack(), journey(), "C1", NOW)).toBe(true);
  });

  it("asks again when fewer than min_steps are left of a full pack, not of a short one", () => {
    const server = journey();
    server.sections[0]!.chapters[2]!.completed = true;
    server.sections[0]!.chapters[3]!.completed = true;
    // B1, B2 left (2 < 3).
    expect(shouldRefreshPack(pack(), server, "B1", NOW)).toBe(true);
    // A pack that came with fewer than min_steps already held every step there was.
    const short = pack({ min_steps: 20 });
    expect(shouldRefreshPack(short, server, "B1", NOW)).toBe(false);
  });

  it("plays online with nothing waiting, else from the pack, else not at all", () => {
    const step = packStep(pack(), "A3");
    expect(step?.puzzle.puzzle_id).toBe("puzzle-A3");
    expect(packStep(pack(), "C1")).toBeNull();
    expect(playMode(true, 0, step)).toBe("online");
    expect(playMode(true, 0, null)).toBe("online");
    expect(playMode(false, 0, step)).toBe("offline");
    expect(playMode(true, 2, step)).toBe("offline");
    expect(playMode(false, 0, null)).toBe("unavailable");
    expect(playMode(true, 1, null)).toBe("unavailable");
  });
});
