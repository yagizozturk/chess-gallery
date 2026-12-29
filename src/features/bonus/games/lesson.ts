import type { Uci } from "@/features/puzzle/engine/uci";

// The order of an opening's lesson (specs/036-bonus-games), as pure functions. For each of the player's
// moves: the Master shows it, the player plays the same one; then the other side's answer is played.

export type LessonStep = {
  phase: /** The Master plays the move, then takes it back. */ | "show" /** The player's turn to play it. */ | "repeat" /** The other side's move. */ | "answer" | "done";
  /** The move it is about: so many were played before it. */
  ply: number;
};

export function firstStep(firstPly: number): LessonStep {
  return firstPly === 0 ? { phase: "show", ply: 0 } : { phase: "answer", ply: 0 };
}

/** What follows a step of a lesson of `moves` moves; the last one is the player's. */
export function nextStep({ phase, ply }: LessonStep, moves: number): LessonStep {
  switch (phase) {
    case "show":
      return { phase: "repeat", ply };
    case "repeat":
      return ply + 1 < moves ? { phase: "answer", ply: ply + 1 } : { phase: "done", ply: moves };
    case "answer":
      return { phase: "show", ply: ply + 1 };
    case "done":
      return { phase, ply };
  }
}

/** The hint: the move is shown again, as often as the player likes. */
export function showAgain(step: LessonStep): LessonStep {
  return step.phase === "repeat" ? { phase: "show", ply: step.ply } : step;
}

/** The player played the move that was shown. */
export function isShownMove(step: LessonStep, moves: readonly Uci[], played: Uci): boolean {
  return step.phase === "repeat" && moves[step.ply] === played;
}
