// =================================================================================================
// What the Master (assets/rive/master.riv) does at each moment of a puzzle. He stands idle and blinks
// (the file blinks on its own); with nothing happening on the player's turn he thinks now and then;
// he talks while the bubble says something, looks sad after a wrong move, and reacts once to a right
// move (happy), the solve (celebrate; surprised first for a checkmate) and a hint. Plain data, so the
// tests read it without the Rive runtime.
// =================================================================================================

/** The .riv's `mood` number. */
export type MasterMood = "idle" | "think" | "talk" | "sad";
/** The .riv's triggers: each plays once, then the mood comes back. */
export type MasterReaction = "happy" | "celebrate" | "surprised" | "hint";

export const MOOD_VALUES: Record<MasterMood, number> = { idle: 0, think: 1, talk: 2, sad: 3 };

/** What the Master watches on the puzzle screen. */
export type MasterWatch = {
  /** Right moves, wrong moves and hints in this attempt (all 0 again when it starts over). */
  correct: number;
  wrong: number;
  hints: number;
  /** The puzzle is solved; `mate`: with a checkmate. */
  solved: boolean;
  mate: boolean;
  /** The player's turn and nothing moving: the time he may think. */
  waiting: boolean;
};

export const NO_WATCH: MasterWatch = { correct: 0, wrong: 0, hints: 0, solved: false, mate: false, waiting: false };

/** How long he stays sad after a wrong move. */
export const SAD_MS = 2200;
/** On the player's turn with nothing happening: he thinks after this long, for this long, and again. */
export const THINK_AFTER_MS = 5000;
export const THINK_MS = 4000;
/** The surprised reaction (the .riv's 66 frames at 60 fps): a checkmate's celebration starts after it. */
export const SURPRISED_MS = 1100;

/** The reactions from one moment to the next, each with its delay in ms. A wrong move is a mood (sad), not a reaction. */
export function reactionsBetween(before: MasterWatch, now: MasterWatch): { reaction: MasterReaction; at: number }[] {
  const reactions: { reaction: MasterReaction; at: number }[] = [];
  if (now.hints > before.hints) reactions.push({ reaction: "hint", at: 0 });
  if (now.solved && !before.solved) {
    if (now.mate) reactions.push({ reaction: "surprised", at: 0 }, { reaction: "celebrate", at: SURPRISED_MS });
    else reactions.push({ reaction: "celebrate", at: 0 });
  } else if (now.correct > before.correct) {
    reactions.push({ reaction: "happy", at: 0 });
  }
  return reactions;
}

/** A wrong move from one moment to the next. */
export function wentWrong(before: MasterWatch, now: MasterWatch): boolean {
  return now.wrong > before.wrong;
}

/** How long he talks for a line in the bubble: longer lines a little longer. */
export function talkMs(text: string): number {
  return Math.min(1800, Math.max(800, 300 + 55 * text.length));
}

/** The mood now, the most important first: sad after a wrong move, then talking, then thinking. */
export function moodOf({ sad, talking, thinking }: { sad: boolean; talking: boolean; thinking: boolean }): MasterMood {
  if (sad) return "sad";
  if (talking) return "talk";
  if (thinking) return "think";
  return "idle";
}
