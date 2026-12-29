// Shapes of the jsonb the RPCs return (the generated types only say `Json`).
// Keep in step with supabase/migrations/*: complete_onboarding, get_journey, guess_painting,
// save_puzzle_attempt, and the bonus games' functions.
import type { BrushRules } from "@/features/titles/title-rules";
import type { Database } from "@/lib/database.types";

type PublicSchema = Database["public"];
export type StartLevel = PublicSchema["Enums"]["start_level"];
export type AttemptStatus = PublicSchema["Enums"]["attempt_status"];
export type PuzzleType = PublicSchema["Enums"]["puzzle_type"];
export type Profile = Pick<PublicSchema["Tables"]["profiles"]["Row"], "id" | "display_name" | "start_level">;

/** start_puzzle_attempt row. */
type AssignmentRow = PublicSchema["Functions"]["start_puzzle_attempt"]["Returns"][number];
/**
 * start_puzzle_attempt. theme_*: the puzzle's heaviest theme, null when it has none. The last three
 * (specs/035-title-bar) are missing when the puzzle comes from an offline pack.
 */
export type PuzzleAssignment = Omit<AssignmentRow, "theme_slug" | "theme_title" | "brush_state" | "had_mistake" | "brush_loss" | "hints_taken"> & {
  theme_slug: string | null;
  theme_title: string | null;
  brush_state?: BrushState;
  /** A wrong move was made in it on an earlier visit that never ended. */
  had_mistake?: boolean;
  /** What giving up, or a solve with a wrong move, takes now; 0 when nothing can be lost. */
  brush_loss?: number;
  /** Hints taken in it so far, on earlier visits that never ended too. */
  hints_taken?: number;
};

/** open: the puzzle can earn or cost brushes. lost: it cost them before. solved: a replay. */
export type BrushState = "open" | "lost" | "solved";

/**
 * What a finished puzzle did to the brushes. gain: earned. hints: solved, nothing left after the hints.
 * loss: a wrong move, or given up (0 at a level's threshold). spent: lost on this puzzle before. replay:
 * solved before. unpaid: an offline solve that did not add up.
 */
export type BrushOutcome = "gain" | "hints" | "loss" | "spent" | "replay" | "unpaid";

/** get_chapter_preview: what the step popup on the map shows. theme_*: as in PuzzleAssignment. */
export type ChapterPreview = {
  puzzle_rating: number;
  theme_slug: string | null;
  theme_title: string | null;
};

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
  /** A few sentences about the painting in the player's language; null without one. */
  description?: string | null;
  /** Two or three short facts in the player's language (specs/032); null or missing without any. */
  facts?: PaintingFact[] | null;
  license?: string;
  source_url?: string | null;
  full_image_url?: string | null;
};

/** What a fact is about; picks its icon. matters: the painting's place in art history. */
export type PaintingFactKind = "look" | "story" | "technique" | "matters";

/** A short fact about a painting: a heading (≤ 28 characters) and a line or two (≤ 110). */
export type PaintingFact = { heading: string; body: string; kind?: PaintingFactKind | null };

/** A step of a section: one chapter, one puzzle, one tile. */
export type SectionChapter = {
  chapter_id: string;
  order_index: number;
  /** Picks the icon on the map. Says nothing about the puzzle the step gets. */
  type: PuzzleType;
  is_final: boolean;
  completed: boolean;
};

export type JourneySectionStatus = "locked" | "active" | "completed";

export type DecorationKind = PublicSchema["Enums"]["decoration_kind"];

/** What stands in the empty side of a bend of the route (section_decorations). */
export type SectionDecoration = {
  /** 0 = the first bend from the top. */
  bend: number;
  /** lottie: Lottie JSON. image: PNG, WebP or GIF. */
  kind: DecorationKind;
  /** Path in the public decorations bucket. */
  path: string;
};

/** A full-width picture under a section's first step (section_gates). */
export type SectionGate = {
  /** lottie: Lottie JSON. image: PNG, WebP or GIF. */
  kind: DecorationKind;
  /** Path in the public decorations bucket. */
  path: string;
  /** Height / width. */
  aspect: number;
};

/** One section of the map (get_journey). A locked section has steps, but no tiles, progress or painting name. */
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
  /** Signed URLs (null if signing failed) of the open tiles. */
  tiles: { tile_index: number; url: string | null }[];
  /** The section's steps, in order. */
  chapters: SectionChapter[];
  /** The step the player can play here; null when the section is locked or every step is done. */
  next_chapter_id: string | null;
  /** Guesses are not limited: from the first open tile until the painting is guessed or every tile is open. */
  can_guess: boolean;
  painting: Pick<PaintingInfo, "id" | "width" | "height" | "title" | "artist" | "year" | "museum" | "description" | "facts" | "full_image_url">;
  /** By bend; a bend without a row stays empty. */
  decorations: SectionDecoration[];
  /** Most sections have none. */
  gate: SectionGate | null;
  /** The section's own name in the player's language ("The Grand Gallery"), not the painting's; null without one. */
  name: string | null;
  /** The wheels between its steps (specs/036-bonus-games). Missing in a journey kept from before 2026-12-30. */
  wheels?: SectionWheel[];
};

/** A figure the map puts at random beside the route where a section has no decoration (map_figures). */
export type MapFigure = {
  /** lottie: Lottie JSON. image: PNG, WebP or GIF. */
  kind: DecorationKind;
  /** Path in the public decorations bucket (figures/…). */
  path: string;
  /** The side of the screen it is drawn for (_right, _left, _mix in its file name). Missing before 2026-12-22: any. */
  side?: FigureSide;
  /** Height / width of the picture. Missing before 2026-12-22: 1 (square). */
  aspect?: number;
  /** Its silhouette (figure-shape.ts): rows joined by '/', 0 empty and 1 drawn. null or missing (a Lottie, before 2026-12-22): the whole box. */
  shape?: string | null;
  /** Sections it never stands in: it looks like their painting (figure-exclusions.json). */
  not_in_sections?: string[];
};

/** Where a figure may stand: in a hollow on the left of the route, on the right, or on either. */
export type FigureSide = "left" | "right" | "any";

export type Journey = {
  sections: JourneySection[];
  /** Every figure, the same for all sections (npm run figure:sync). */
  figures: MapFigure[];
  /** Sky motifs for the hollows no decoration or figure fills (assets/map/fix-sky). Missing before 2026-12-22: none. */
  skies?: MapFigure[];
  focus_section_id: string | null;
  urls_expire_at: string;
  /**
   * Coin balance (the ledger's sum); the current clean-solve streak (puzzles in a row with no wrong
   * move and no hint, on the stat bars); day_streak: days in a row with a solve, Europe/Istanbul (profile).
   */
  player: { coins: number; clean_streak: number; day_streak: number };
  /** Titles, tiers and stars, and the loss and hint numbers (specs/035). Missing in a journey kept from before 2026-12-28. */
  brush_rules?: BrushRules;
  /** The running x2; null without one (specs/036-bonus-games). */
  boost?: Boost | null;
};

export type GuessResult = {
  is_correct: boolean;
  coins: number;
  guess_bonus: number;
  achievements: string[];
  painting: PaintingInfo | null;
  next_chapter_id: string | null;
};

export type SaveAttemptResult = {
  attempt_id: string;
  /** Completed with no wrong move and no hint (rating score 1; a solve with help scores 0, like a fail). */
  clean: boolean;
  rated: boolean;
  duration_ms: number;
  rating_before: number | null;
  rating_after: number | null;
  rating_delta: number | null;
  coins: {
    /** Everything earned, never negative; what was lost is apart. */
    total: number;
    /** What the puzzle earned, the x2 counted in. */
    puzzle: number;
    /** 2 when a wheel's x2 doubled `puzzle` (specs/036-bonus-games), else 1. */
    multiplier?: number;
    /** Brushes the puzzle took (specs/035). */
    lost?: number;
    outcome?: BrushOutcome;
    final_bonus: number;
    /** Every tile of the section is now open: paid once per section. */
    full_collection: number;
    /** Coins of the achievements this save granted. */
    achievements: number;
    /** coins = round(base × difficulty × time × streak × hints); null when the solve earns no coins. accuracy: shown only. */
    breakdown: { coins: number; base: number; difficulty: number; accuracy: number; time: number; streak: number; hints: number } | null;
  };
  /** The brush total before and after this save, bonuses included. */
  balance?: { before: number; after: number };
  streak: { current: number; best: number };
  chapter_completed: boolean;
  section_completed: boolean;
  revealed_tile_index: number | null;
  guess_unlocked: boolean;
  next_chapter_id: string | null;
  /** Achievement slugs this save granted (full_collection). */
  achievements: string[];
  /** On a solve only (null otherwise; missing from a server without it): the day streak screen's data. */
  day_streak?: DayStreak | null;
  /**
   * Solved offline (specs/030-offline-play): the app's own result until the sync. Brushes, rating and
   * streak are not known yet; the tile and the next step are.
   */
  pending?: boolean;
  /** The app's own mark: the puzzle was given up, not solved. */
  quit?: boolean;
};

/** The day streak after a solve (specs/024-day-streak-screen), Europe/Istanbul days. */
export type DayStreak = {
  /** Days in a row with a solve, this one included. */
  count: number;
  /** No other solve today: the app shows the day streak screen after the result. */
  first_today: boolean;
  /** Monday to Sunday of this week: true on a day with a solve. */
  week: boolean[];
  /** Today in `week`: 0 (Monday) to 6 (Sunday). */
  today: number;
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

/** The two boards of the leaderboard screen (specs/017-leaderboard). */
export type LeaderboardPeriod = "weekly" | "all_time";

export type LeaderboardEntry = {
  /** Shared by a tie (1, 1, 3). null on the player's own row when they have no coins in the period. */
  rank: number | null;
  display_name: string | null;
  coins: number;
  /** Picks the avatar piece; null before onboarding. */
  start_level: StartLevel | null;
  /** The level of all their brushes, on both boards (title-rules.ts placeOfLevel). */
  title_level?: number;
  is_me: boolean;
};

export type Leaderboard = {
  period: LeaderboardPeriod;
  /** The weekly board's reset (next Monday 00:00, Europe/Istanbul); null for all time. */
  ends_at: string | null;
  /** Best first, at most 50. */
  entries: LeaderboardEntry[];
  /** The calling player, always, even off the board; null only without a profile. */
  me: LeaderboardEntry | null;
};

// Bonus games (specs/036-bonus-games): get_bonus, spin_bonus_wheel, start_bonus_game and each game's own
// functions. Moves are UCI ("e2e4").

export type BonusGameType = PublicSchema["Enums"]["bonus_game_type"];

/** open: its step is solved or the painting guessed. won: played and won at least once. */
export type WheelStatus = "locked" | "open" | "won";

/** A wheel on the map, right after a step. */
export type SectionWheel = { wheel_id: string; after_step: number; status: WheelStatus };

/** The x2 on puzzle coins. now: the server's clock when it was asked. */
export type Boost = { multiplier: number; ends_at: string; now: string };

/** What a win paid. boost_minutes: 0 without an x2. */
export type BonusReward = { coins: number; boost_minutes: number; multiplier: number };

export type FamousGameDetails = {
  title: string;
  description: string;
  white: string;
  black: string;
  /** For "Now you are …". */
  white_short: string;
  black_short: string;
  year: number | null;
  event: string | null;
};

/** The game a wheel stopped on: what the player may know before playing it. */
export type BonusGame =
  | { type: "check_bombs" | "find_blunder"; details: Record<string, never> }
  | { type: "famous_game"; details: FamousGameDetails }
  | { type: "opening"; details: { name: string } };

/** get_bonus, spin_bonus_wheel. game: null before the spin. */
export type BonusInfo = {
  wheel_id: string;
  won: boolean;
  /** What a win pays now. perfect_coins: an opening without a mistake (0: nothing left to earn), null in the other games. */
  reward: BonusReward & { perfect_coins: number | null };
  game: BonusGame | null;
};

export type CheckBombsStart = { attempt_id: string; type: "check_bombs"; start_fen: string; time_limit_seconds: number; max_wrong: number };
export type FindBlunderStart = {
  attempt_id: string;
  type: "find_blunder";
  start_fen: string;
  guesses: number;
  /** Guessed on an earlier visit. */
  wrong_squares: string[];
};
/** hint: what the hints on the move to find have shown. coins: what a win pays now; null when it was won before. */
export type FamousGameState = { hint: { level: number; from: string; to: string | null } | null; coins: number | null };
export type FamousGameStart = FamousGameState & {
  attempt_id: string;
  type: "famous_game";
  start_fen: string;
  /** The game up to where the player is: never a move they have not found. */
  moves: string[];
  /** How many moves come before the player's first one. */
  first_ply: number;
  moves_to_find: number;
  hints_per_move: number;
};
export type OpeningStart = {
  attempt_id: string;
  type: "opening";
  start_fen: string;
  moves: string[];
  /** 0: the player is white, 1: black. */
  first_ply: number;
  /** What the lesson says about each move. */
  comments: string[];
  /** The test's accuracy that wins. */
  pass_percent: number;
};

/** start_bonus_game. */
export type BonusStart = CheckBombsStart | FindBlunderStart | FamousGameStart | OpeningStart;

export type BonusAttemptStatus = PublicSchema["Enums"]["bonus_attempt_status"];
/** What every answer says. reward: null for a loss, and for a win that pays nothing any more. */
export type BonusVerdict = { status: BonusAttemptStatus; reward: BonusReward | null };
/** solution: the blundered piece's square and the moves that punish it, once the attempt is over. */
export type BlunderVerdict = BonusVerdict & { wrong_squares: string[]; solution: { square: string; moves: string[] } | null };
/** reply: the opponent's answer to a right move; null after the last one. */
export type FamousMoveVerdict = BonusVerdict & { right: boolean; reply: string | null };
/** accuracy: 0 to 100; 100 only for a perfect test. */
export type OpeningVerdict = BonusVerdict & { accuracy: number };
