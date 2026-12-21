import type { QueuedAttempt, SyncResponse } from "@/features/offline/types";

// What a sync answer does to the queue (specs/030-offline-play). Plain, so the tests read it.
//   accepted, duplicate: done (the server has it).
//   rejected: done too (sending it again changes nothing); a solve refused as played on another device
//     is told to the player once.
//   deferred: stays, for the next call (more solves than one call takes).
// An attempt the answer does not mention stays as well.

export type SyncApplied = {
  /** Out of the queue. */
  done: string[];
  /** Solves refused because the step was played on another device. */
  playedElsewhere: number;
  /** Still waiting (deferred). */
  waiting: number;
  /** Refused as invalid (a bug or a tampered queue), for the error report. */
  invalid: { clientAttemptId: string; detail: string | undefined }[];
};

export function applySyncResponse(sent: QueuedAttempt[], response: SyncResponse): SyncApplied {
  const byId = new Map(sent.map((attempt) => [attempt.clientAttemptId, attempt]));
  const applied: SyncApplied = {
    done: [],
    playedElsewhere: 0,
    waiting: 0,
    invalid: [],
  };
  for (const result of response.results) {
    const attempt = byId.get(result.client_attempt_id);
    if (!attempt) continue;
    if (result.outcome === "deferred") {
      applied.waiting += 1;
      continue;
    }
    applied.done.push(attempt.clientAttemptId);
    if (result.outcome === "rejected") {
      if (result.reason === "played_elsewhere" && attempt.status === "completed") applied.playedElsewhere += 1;
      if (result.reason === "invalid")
        applied.invalid.push({
          clientAttemptId: attempt.clientAttemptId,
          detail: result.detail,
        });
    }
  }
  return applied;
}
