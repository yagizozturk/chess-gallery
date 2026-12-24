// =================================================================================================
// The Master's voice on the puzzle screen (specs/031-character-voice): which line belongs to which
// moment, how often each moment speaks, and the limits. Everything to tune is here; the rules that
// read it are in voice-director.ts.
//
// A new line: put the mp3 in assets/audio/eleven-labs/, add one row to its group below, and its
// bubble text under `voice.lines.<id>` in src/i18n/en.ts and tr.ts (a test checks both are there).
// The voice is English in every language; the bubble says the same in the player's language.
// =================================================================================================

/** The moments the Master speaks at. `white` / `black`: the player's turn starts, by the player's colour. */
export type VoiceGroup = "white" | "black" | "correct" | "wrong" | "hint" | "idle" | "solved" | "mate" | "streak";

/** The lines that end a puzzle: at most one, it may cut a line short and need not wait for the silence. */
export const FINISH_GROUPS: readonly VoiceGroup[] = ["mate", "streak", "solved"];

export type VoiceLine = {
  /** The file's name without `.mp3`; the bubble's text is `voice.lines.<id>`. */
  id: string;
  /** The bundled file (require). */
  source: number;
};

const line = (id: string, source: number): VoiceLine => ({ id, source });

export const VOICE_GROUPS: Record<VoiceGroup, readonly VoiceLine[]> = {
  white: [
    line("white_to_play", require("../../../../assets/audio/eleven-labs/white_to_play.mp3")),
    line("your_move_white", require("../../../../assets/audio/eleven-labs/your_move_white.mp3")),
    line("white_begins", require("../../../../assets/audio/eleven-labs/white_begins.mp3")),
  ],
  black: [
    line("black_to_play", require("../../../../assets/audio/eleven-labs/black_to_play.mp3")),
    line("your_move_black", require("../../../../assets/audio/eleven-labs/your_move_black.mp3")),
  ],
  correct: [
    line("excellent", require("../../../../assets/audio/eleven-labs/excellent.mp3")),
    line("very_good", require("../../../../assets/audio/eleven-labs/very_good.mp3")),
    line("well_spotted", require("../../../../assets/audio/eleven-labs/well_spotted.mp3")),
    line("that_is_the_idea", require("../../../../assets/audio/eleven-labs/that_is_the_idea.mp3")),
    line("quite_right", require("../../../../assets/audio/eleven-labs/quite_right.mp3")),
  ],
  wrong: [
    line("not_quite", require("../../../../assets/audio/eleven-labs/not_quite.mp3")),
    line("hmm_think_again", require("../../../../assets/audio/eleven-labs/hmm_think_again.mp3")),
    line("have_another_look", require("../../../../assets/audio/eleven-labs/have_another_look.mp3")),
    line("there_is_a_better_move", require("../../../../assets/audio/eleven-labs/there_is_a_better_move.mp3")),
    line("patience_my_friend", require("../../../../assets/audio/eleven-labs/patience_my_friend.mp3")),
  ],
  hint: [
    line("perhaps_this_will_help", require("../../../../assets/audio/eleven-labs/perhaps_this_will_help.mp3")),
    line("look_closely_here", require("../../../../assets/audio/eleven-labs/look_closely_here.mp3")),
  ],
  idle: [
    line("take_your_time", require("../../../../assets/audio/eleven-labs/take_your_time.mp3")),
    line("look_at_the_entire_board", require("../../../../assets/audio/eleven-labs/look_at_the_entire_board.mp3")),
    line("hmm_what_are_we_missing", require("../../../../assets/audio/eleven-labs/hmm_what_are_we_missing.mp3")),
  ],
  solved: [
    line("brilliantly_done", require("../../../../assets/audio/eleven-labs/brilliantly_done.mp3")),
    line("masterful_solution", require("../../../../assets/audio/eleven-labs/masterful_solution.mp3")),
    line("well_played_my_friend", require("../../../../assets/audio/eleven-labs/well_played_my_friend.mp3")),
    line("now_that_is_good_chess", require("../../../../assets/audio/eleven-labs/now_that_is_good_chess.mp3")),
    line("i_could_not_do_it_better_myself", require("../../../../assets/audio/eleven-labs/i_could_not_do_it_better_myself.mp3")),
    line("you_have_made_an_old_man_proud", require("../../../../assets/audio/eleven-labs/you_have_made_an_old_man_proud.mp3")),
  ],
  mate: [
    line("and_that_is_checkmate", require("../../../../assets/audio/eleven-labs/and_that_is_checkmate.mp3")),
    line("and_so_the_king_falls", require("../../../../assets/audio/eleven-labs/and_so_the_king_falls.mp3")),
  ],
  streak: [
    line("you_are_on_fire", require("../../../../assets/audio/eleven-labs/you_are_on_fire.mp3")),
    line("there_is_no_stopping_you", require("../../../../assets/audio/eleven-labs/there_is_no_stopping_you.mp3")),
    line("wow_you_will_be_teaching_me_soon", require("../../../../assets/audio/eleven-labs/wow_you_will_be_teaching_me_soon.mp3")),
  ],
};

export type VoiceRules = {
  /** Chance (0..1) that a moment speaks, when nothing else stops it. */
  chance: {
    /** The player's turn starts (white / black). */
    turn: number;
    /** The same, in the first puzzle since the app was opened. */
    firstTurn: number;
    /** A right move that does not end the puzzle. */
    correct: number;
    /** The puzzle's first wrong move (the later ones never speak). */
    firstWrong: number;
    hint: number;
    idle: number;
    /** The end, when it is neither a checkmate nor a streak milestone. */
    solved: number;
    mate: number;
    streak: number;
  };
  /** Silence between two lines, from the end of one to the start of the next (the end's line skips it). */
  minGapMs: number;
  /** Lines in one puzzle, the end's included. */
  maxLinesPerPuzzle: number;
  /** Of those, kept for the end's line. */
  reservedForFinish: number;
  /** No move on the player's turn for this long (in the foreground): the idle line. */
  idleMs: number;
  maxIdlePerPuzzle: number;
  /** The clean streak this solve reaches that the streak line celebrates. */
  streakThresholds: readonly number[];
  /** A line counts as over this long after it started if the player never says it ended. */
  lineFallbackMs: number;
  /** From the moment to the voice, so it does not land on the board's own sound (hamle, dogru_hamle, puzzle_confetti…). */
  startDelayMs: Record<VoiceGroup, number>;
};

export const VOICE_RULES: VoiceRules = {
  chance: {
    turn: 0.75,
    firstTurn: 1,
    correct: 0.75,
    firstWrong: 1,
    hint: 0.75,
    idle: 1,
    solved: 0.75,
    mate: 1,
    streak: 1,
  },
  minGapMs: 8000,
  maxLinesPerPuzzle: 3,
  reservedForFinish: 1,
  idleMs: 30_000,
  maxIdlePerPuzzle: 1,
  streakThresholds: [3, 5, 10],
  lineFallbackMs: 3000,
  startDelayMs: {
    white: 250,
    black: 250,
    correct: 400,
    wrong: 350,
    hint: 300,
    idle: 0,
    solved: 900,
    mate: 900,
    streak: 900,
  },
};
