import { describe, expect, it } from "@jest/globals";

import { solve } from "@/features/offline/__tests__/fixtures";
import { applySyncResponse } from "@/features/offline/sync-results";
import type { SyncOutcome } from "@/features/offline/types";

const accepted = (id: string): SyncOutcome => ({ client_attempt_id: id, outcome: "accepted", issue: null, result: {} as never });

describe("sync results", () => {
  it("takes out what the server has and keeps what it deferred", () => {
    const sent = [solve("A3"), solve("A4"), solve("B1"), solve("B2")];
    const applied = applySyncResponse(sent, {
      synced_at: "2026-12-21T13:00:00Z",
      results: [
        accepted("client-A3"),
        { client_attempt_id: "client-A4", outcome: "duplicate", result: { status: "completed", coins_earned: 10, rating_after: 1400, issue: null } },
        { client_attempt_id: "client-B1", outcome: "deferred", reason: "sync_limit" },
      ],
    });
    // B2 was not answered: it stays too.
    expect(applied.done).toEqual(["client-A3", "client-A4"]);
    expect(applied.waiting).toBe(1);
  });

  it("counts steps played on another device and reports invalid ones", () => {
    const sent = [solve("A3"), solve("A4", { status: "abandoned" }), solve("B1")];
    const applied = applySyncResponse(sent, {
      synced_at: "2026-12-21T13:00:00Z",
      results: [
        { client_attempt_id: "client-A3", outcome: "rejected", reason: "played_elsewhere" },
        { client_attempt_id: "client-A4", outcome: "rejected", reason: "played_elsewhere" },
        { client_attempt_id: "client-B1", outcome: "rejected", reason: "invalid", detail: "bad counters" },
        accepted("client-unknown"),
      ],
    });
    expect(applied.done).toEqual(["client-A3", "client-A4", "client-B1"]);
    // Only a solve is told; a give-up elsewhere is nothing to the player.
    expect(applied.playedElsewhere).toBe(1);
    expect(applied.invalid).toEqual([{ clientAttemptId: "client-B1", detail: "bad counters" }]);
  });
});
