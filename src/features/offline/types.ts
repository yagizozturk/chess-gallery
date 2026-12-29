import type { PuzzleType, SaveAttemptResult } from "@/api/types";

// Shapes of offline play (specs/030-offline-play, contracts/rpc.md).

/** A step of the pack: its chapter, its tile and its reserved puzzle. */
export type OfflinePackStep = {
  position: number;
  chapter_id: string;
  section_id: string;
  order_index: number;
  is_final: boolean;
  /** The tile this step opens (the player's shuffled order). */
  tile_index: number;
  puzzle: {
    puzzle_id: string;
    puzzle_type: PuzzleType;
    puzzle_rating: number;
    theme_slug: string | null;
    theme_title: string | null;
    start_fen: string;
    setup_move: string | null;
    moves: string;
  };
};

/** A painting of the pack: every tile and the full image, signed (the cache keeps them by path). */
export type OfflinePackSection = {
  section_id: string;
  total_tiles: number;
  tiles: { tile_index: number; url: string | null }[];
  full_image_url: string | null;
};

/** get_offline_pack. */
export type OfflinePack = {
  pack_id: string;
  created_at: string;
  /** offline_pack_min_steps when it was made: a new pack comes when fewer steps are left. */
  min_steps: number;
  steps: OfflinePackStep[];
  sections: OfflinePackSection[];
  urls_expire_at: string;
};

/** An attempt played offline, waiting for the sync (in queue order). */
export type QueuedAttempt = {
  clientAttemptId: string;
  packId: string;
  chapterId: string;
  sectionId: string;
  puzzleId: string;
  status: "completed" | "abandoned";
  durationMs: number;
  /** When it ended, the device's clock (ISO). */
  finishedAt: string;
  /** Each player move (right or wrong), in ms from the start. */
  moveOffsetsMs: number[];
  correctMoveCount: number;
  wrongMoveCount: number;
  hintCount: number;
  maxCorrectStreak: number;
  /** A wrong move was made in this puzzle on an earlier visit that never ended (specs/035). */
  mistakeBefore?: boolean;
  /** Hints taken in it on such a visit. */
  hintsBefore?: number;
  /** Played in an app that knows the title bar's rules; missing from one version 1.0 queued. */
  brushRules?: boolean;
  /** The tile it opens (a solve), for the map until the sync. */
  tileIndex: number;
};

export type SyncOutcome =
  | {
      client_attempt_id: string;
      outcome: "accepted";
      issue: "clock" | "moves" | "speed" | null;
      result: SaveAttemptResult;
    }
  | {
      client_attempt_id: string;
      outcome: "duplicate";
      result: {
        status: string;
        coins_earned: number;
        rating_after: number | null;
        issue: string | null;
      };
    }
  | {
      client_attempt_id: string;
      outcome: "rejected";
      reason: "played_elsewhere" | "not_in_pack" | "chapter_locked" | "invalid";
      detail?: string;
    }
  | { client_attempt_id: string; outcome: "deferred"; reason: "sync_limit" };

/** sync_offline_attempts. */
export type SyncResponse = { results: SyncOutcome[]; synced_at: string };
