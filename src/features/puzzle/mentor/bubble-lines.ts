import { comboShown } from "@/features/puzzle/board/effects/combo";
import { type BoardEvent, eventOf, type ThemeLabel } from "@/features/puzzle/board/effects/events";
import { BUBBLE_LINE_MS } from "@/features/puzzle/board/effects/timing";

// =================================================================================================
// What the mentor says in the bubble over the board (specs/020-mentor-bubble). The game's own texts
// ("FORK!", "CHECKMATE!", "COMBO x3", "25. Bf6!!") take turns in it, the most important first, each
// for a while; when they are said, the status line ("White to play", "Correct!") comes back. Plain data:
// the tests read it without the animation library or the translations.
// =================================================================================================

export type BubbleLine =
  | { kind: "label"; label: ThemeLabel }
  | { kind: "combo"; count: number }
  | { kind: "notation"; notation: string };

/** A line and when it is said, in ms from the moment it came with. */
export type TimedBubbleLine = { line: BubbleLine; start: number; end: number };

/** A moment's lines, in the order they are said: the theme's label, the combo, the solving move. */
export function bubbleLinesOf(moment: readonly BoardEvent[]): { line: BubbleLine; at: number }[] {
  const lines: { line: BubbleLine; at: number }[] = [];
  const theme = eventOf(moment, "theme");
  if (theme) lines.push({ line: { kind: "label", label: theme.label }, at: theme.at });
  const correct = eventOf(moment, "correct");
  if (correct && comboShown(correct.combo)) lines.push({ line: { kind: "combo", count: correct.combo }, at: correct.at });
  const solved = eventOf(moment, "solved");
  if (solved?.notation) lines.push({ line: { kind: "notation", notation: solved.notation }, at: solved.at });
  return lines;
}

/**
 * When each line is said: not before its event, and not before the one before it is over. `busyFor`:
 * how long the lines already in the bubble still take, in ms from now.
 */
export function scheduleBubbleLines(lines: readonly { line: BubbleLine; at: number }[], busyFor = 0): TimedBubbleLine[] {
  let free = Math.max(0, busyFor);
  return lines.map(({ line, at }) => {
    const start = Math.max(at, free);
    free = start + BUBBLE_LINE_MS;
    return { line, start, end: free };
  });
}
