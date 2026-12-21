import { describe, expect, it } from "@jest/globals";

import { journey, pack } from "@/features/offline/__tests__/fixtures";
import { offlineAssignment, offlineResult, queuedAttempt } from "@/features/offline/offline-attempt";
import { applyOfflineProgress } from "@/features/offline/optimistic-journey";

const finish = {
  clientAttemptId: "client-1",
  status: "completed" as const,
  durationMs: 12_345.6,
  finishedAt: new Date("2026-12-21T12:30:00Z"),
  moveOffsetsMs: [4_000.4, 9_000.7],
  correctMoveCount: 1,
  wrongMoveCount: 1,
  hintCount: 0,
  maxCorrectStreak: 1,
};

describe("offline attempt", () => {
  it("hands out the pack's reserved puzzle under the app's own id", () => {
    const step = pack().steps[0]!;
    const assignment = offlineAssignment(step, "client-1", new Date("2026-12-21T12:29:00Z"));
    expect(assignment).toMatchObject({
      attempt_id: "client-1",
      puzzle_id: "puzzle-A3",
      setup_move: "a7a6",
      is_final: false,
      already_completed: false,
      started_at: "2026-12-21T12:29:00.000Z",
    });
  });

  it("queues whole milliseconds and the tile it opens", () => {
    const p = pack();
    const attempt = queuedAttempt(p, p.steps[1]!, finish);
    expect(attempt).toMatchObject({
      packId: "pack-1",
      chapterId: "A4",
      sectionId: "A",
      puzzleId: "puzzle-A4",
      durationMs: 12_346,
      moveOffsetsMs: [4_000, 9_001],
      finishedAt: "2026-12-21T12:30:00.000Z",
      tileIndex: 3,
    });
  });

  it("shows the tile and the next step, the brushes and rating pending", () => {
    const p = pack();
    const result = offlineResult(journey(), p, queuedAttempt(p, p.steps[0]!, finish));
    expect(result).toMatchObject({
      pending: true,
      chapter_completed: true,
      section_completed: false,
      revealed_tile_index: 2,
      next_chapter_id: "A4",
      rated: false,
      rating_delta: null,
      day_streak: null,
      clean: false,
    });
    expect(result.coins.total).toBe(0);
  });

  it("completes the painting on its last tile", () => {
    const p = pack();
    const first = queuedAttempt(p, p.steps[0]!, { ...finish, clientAttemptId: "c1" });
    const before = applyOfflineProgress(journey(), p, [first]);
    const result = offlineResult(before, p, queuedAttempt(p, p.steps[1]!, { ...finish, clientAttemptId: "c2" }));
    expect(result.section_completed).toBe(true);
    expect(result.next_chapter_id).toBe("B1");
  });

  it("has no next step after the pack's last", () => {
    const p = pack();
    expect(offlineResult(journey(), p, queuedAttempt(p, p.steps[3]!, finish)).next_chapter_id).toBeNull();
  });
});
