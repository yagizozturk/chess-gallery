// Shapes of the jsonb the RPCs return (the generated types only say `Json`).
// Keep in step with supabase/migrations/*: complete_onboarding, section_state_json, guess_painting,
// save_puzzle_attempt.
import type { Database } from "@/lib/database.types";

type PublicSchema = Database["public"];
export type StartLevel = PublicSchema["Enums"]["start_level"];
export type AttemptStatus = PublicSchema["Enums"]["attempt_status"];
export type PuzzleType = PublicSchema["Enums"]["puzzle_type"];
export type Profile = Pick<PublicSchema["Tables"]["profiles"]["Row"], "id" | "display_name" | "start_level">;

/** next_puzzle_for_chapter / start_puzzle_attempt row. */
export type PuzzleAssignment = PublicSchema["Functions"]["start_puzzle_attempt"]["Returns"][number];

export type OnboardingResult = {
  profile: Profile & { created_at: string };
  rating: { user_id: string; rating: number; rd: number; volatility: number; updated_at: string };
};

export type PaintingInfo = {
  id: string;
  width: number;
  height: number;
  /** Only once the painting is revealed (guessed or every tile open). */
  title?: string;
  artist?: string;
  year?: string | null;
  museum?: string | null;
  license?: string;
  source_url?: string | null;
  full_image_url?: string | null;
};

export type SectionState = {
  section_id: string;
  order_index: number;
  grid_rows: number;
  grid_cols: number;
  total_tiles: number;
  unlocked: boolean;
  completed: boolean;
  revealed: boolean;
  guessed_correctly: boolean;
  tiles_open: number;
  /** Tiles the player earned, in the order they opened. */
  open_tiles: number[];
  /** Signed URLs (null if signing failed) of the open tiles. */
  tiles: { tile_index: number; url: string | null }[];
  urls_expire_at: string;
  can_guess: boolean;
  guesses_left: number;
  tiles_until_next_guess: number;
  next_chapter_id: string | null;
  painting: PaintingInfo;
  /** The section's steps, in order (from get_section_state). */
  chapters: SectionChapter[];
};

export type SectionChapter = {
  chapter_id: string;
  order_index: number;
  is_final: boolean;
  completed: boolean;
};

export type JourneySectionStatus = "locked" | "active" | "completed";

/** One stop of the main map (get_journey). A locked section has no tiles and no painting name. */
export type JourneySection = {
  section_id: string;
  order_index: number;
  grid_rows: number;
  grid_cols: number;
  total_tiles: number;
  status: JourneySectionStatus;
  tiles_open: number;
  guessed_correctly: boolean;
  revealed: boolean;
  tiles: { tile_index: number; url: string | null }[];
  painting: Pick<PaintingInfo, "id" | "width" | "height" | "title" | "artist" | "year" | "museum" | "full_image_url">;
};

export type Journey = {
  sections: JourneySection[];
  focus_section_id: string | null;
  urls_expire_at: string;
};

export type GuessResult = {
  is_correct: boolean;
  coins: number;
  guess_bonus: number;
  achievements: string[];
  guesses_left: number;
  tiles_until_next_guess: number;
  painting: PaintingInfo | null;
  next_chapter_id: string | null;
};

export type SaveAttemptResult = {
  attempt_id: string;
  /** Completed with no wrong move and no hint (rating score 1; a solve with help scores 0.5). */
  clean: boolean;
  rated: boolean;
  duration_ms: number;
  rating_before: number | null;
  rating_after: number | null;
  rating_delta: number | null;
  coins: {
    total: number;
    puzzle: number;
    final_bonus: number;
    /** Every tile of the section is now open: paid once per section. */
    full_collection: number;
    /** Coins of the achievements this save granted. */
    achievements: number;
    /** coins = round(base × difficulty × accuracy/100 × time × streak); null when the solve earns no coins. */
    breakdown: { coins: number; base: number; difficulty: number; accuracy: number; time: number; streak: number } | null;
  };
  streak: { current: number; best: number };
  chapter_completed: boolean;
  section_completed: boolean;
  revealed_tile_index: number | null;
  guess_unlocked: boolean;
  next_chapter_id: string | null;
  /** Achievement slugs this save granted (full_collection). */
  achievements: string[];
};

export type SaveAttemptInput = {
  attemptId: string;
  status: Exclude<AttemptStatus, "started" | "expired">;
  clientDurationMs: number;
  correctMoveCount: number;
  wrongMoveCount: number;
  hintCount: number;
  maxCorrectStreak: number;
};
