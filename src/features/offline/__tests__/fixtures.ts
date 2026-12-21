import type { Journey, JourneySection } from "@/api/types";
import type { OfflinePack, OfflinePackStep, QueuedAttempt } from "@/features/offline/types";

// A small map for the offline tests: painting A (2x2, two tiles open), B and C (2x1, locked). The pack
// holds A's last two steps and the whole of B, as get_offline_pack builds it with min_steps 3.

function section(id: string, steps: number, status: JourneySection["status"], done = 0): JourneySection {
  const chapters = Array.from({ length: steps }, (_, i) => ({
    chapter_id: `${id}${i + 1}`,
    order_index: i + 1,
    type: "tactic" as const,
    is_final: i === steps - 1,
    completed: i < done,
  }));
  return {
    section_id: id,
    order_index: id.charCodeAt(0),
    grid_rows: 2,
    grid_cols: steps / 2,
    total_tiles: steps,
    status,
    tiles_open: done,
    guessed_correctly: false,
    revealed: false,
    tiles: Array.from({ length: done }, (_, i) => ({ tile_index: i, url: `https://x/${id}/v1/${i}.webp?token=old` })),
    chapters,
    next_chapter_id: status === "locked" ? null : (chapters.find((c) => !c.completed)?.chapter_id ?? null),
    can_guess: status !== "locked" && done >= 1 && done < steps,
    painting: { id: `p-${id}`, width: 100, height: 100, title: null, artist: null, year: null, museum: null, description: null, full_image_url: null },
    decorations: [],
    gate: null,
    name: null,
  } as unknown as JourneySection;
}

export function journey(): Journey {
  return {
    sections: [section("A", 4, "active", 2), section("B", 2, "locked"), section("C", 2, "locked")],
    figures: [],
    focus_section_id: "A",
    urls_expire_at: "2026-12-21T13:00:00Z",
    player: { coins: 40, clean_streak: 2, day_streak: 1 },
  };
}

function step(position: number, sectionId: string, orderIndex: number, tileIndex: number, isFinal: boolean): OfflinePackStep {
  return {
    position,
    chapter_id: `${sectionId}${orderIndex}`,
    section_id: sectionId,
    order_index: orderIndex,
    is_final: isFinal,
    tile_index: tileIndex,
    puzzle: {
      puzzle_id: `puzzle-${sectionId}${orderIndex}`,
      puzzle_type: "tactic",
      puzzle_rating: 1400 + position * 50,
      theme_slug: "fork",
      theme_title: "Fork",
      start_fen: "6k1/p4ppp/8/8/8/8/8/3RR1K1 b - - 0 1",
      setup_move: "a7a6",
      moves: "e1e8",
    },
  };
}

export function pack(overrides: Partial<OfflinePack> = {}): OfflinePack {
  return {
    pack_id: "pack-1",
    created_at: "2026-12-21T12:00:00Z",
    min_steps: 3,
    steps: [step(1, "A", 3, 2, false), step(2, "A", 4, 3, true), step(3, "B", 1, 1, false), step(4, "B", 2, 0, true)],
    sections: [
      {
        section_id: "A",
        total_tiles: 4,
        tiles: [0, 1, 2, 3].map((i) => ({ tile_index: i, url: `https://x/A/v1/${i}.webp?token=pack` })),
        full_image_url: "https://x/A/v1/full.webp?token=pack",
      },
      {
        section_id: "B",
        total_tiles: 2,
        tiles: [0, 1].map((i) => ({ tile_index: i, url: `https://x/B/v1/${i}.webp?token=pack` })),
        full_image_url: "https://x/B/v1/full.webp?token=pack",
      },
    ],
    urls_expire_at: "2026-12-21T13:00:00Z",
    ...overrides,
  };
}

/** A solve of the pack's step for `chapterId`. */
export function solve(chapterId: string, overrides: Partial<QueuedAttempt> = {}): QueuedAttempt {
  const s = pack().steps.find((x) => x.chapter_id === chapterId)!;
  return {
    clientAttemptId: `client-${chapterId}`,
    packId: "pack-1",
    chapterId,
    sectionId: s.section_id,
    puzzleId: s.puzzle.puzzle_id,
    status: "completed",
    durationMs: 12_000,
    finishedAt: "2026-12-21T12:30:00Z",
    moveOffsetsMs: [9_000],
    correctMoveCount: 1,
    wrongMoveCount: 0,
    hintCount: 0,
    maxCorrectStreak: 1,
    tileIndex: s.tile_index,
    ...overrides,
  };
}
