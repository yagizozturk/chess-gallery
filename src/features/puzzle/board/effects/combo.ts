// =================================================================================================
// Combo (specs/019-board-effects, FR-008): right moves in a row within one puzzle. On screen only: the
// coins, the rating and the counters saved with the attempt never see it.
// =================================================================================================

export type ComboStep = "correct" | "wrong" | "reset";

/** "x2" and the counter show from the second right move in a row. */
export const COMBO_SHOWN_FROM = 2;

/** A right move adds one; a wrong move or a puzzle starting over ends the run. */
export function nextCombo(combo: number, step: ComboStep): number {
  return step === "correct" ? combo + 1 : 0;
}

export function comboShown(combo: number): boolean {
  return combo >= COMBO_SHOWN_FROM;
}
