import { useEffect, useRef, useState } from "react";

import type { Journey, SaveAttemptResult, StartLevel } from "@/api/types";
import { hasSolved } from "@/features/onboarding/first-open";
import type { PuzzleState } from "@/features/puzzle/engine/puzzle-engine";
import { track } from "@/lib/analytics";

// The player's first puzzle (specs/037-first-open): the one that opens while they have solved none, by itself
// or from the map. The bubble greets, and the solve says "Your first piece!".

/** How long the greeting stays once it is the player's turn; then the bubble says whose move it is. */
export const GREETING_MS = 3500;

/** Whether this puzzle screen plays the first puzzle, as it was when the screen opened. */
export function useIsFirstPuzzle(journey: Journey | undefined): boolean {
  const [first, setFirst] = useState(() => (journey ? !hasSolved(journey) : null));
  useEffect(() => {
    if (first === null && journey) setFirst(!hasSolved(journey));
  }, [first, journey]);
  return first === true;
}

/** The bubble greets: until the player moves or takes a hint, or has had their turn for GREETING_MS. */
export function useGreeting(first: boolean, engine: PuzzleState | null): boolean {
  const [over, setOver] = useState(false);
  const turn = first && !over && engine?.phase === "player";
  useEffect(() => {
    if (!turn) return;
    const timer = setTimeout(() => setOver(true), GREETING_MS);
    return () => clearTimeout(timer);
  }, [turn]);
  const untouched = !engine || engine.correctMoveCount + engine.wrongMoveCount + engine.hintCount === 0;
  return first && !over && untouched;
}

/** first_puzzle_started and first_puzzle_solved, each once a visit. Returns what tells that it was given up. */
export function useFirstPuzzleEvents({
  first,
  level,
  started,
  result,
}: {
  first: boolean;
  /** The player's start level; null until the profile is known. */
  level: StartLevel | null;
  /** The puzzle is on the board. */
  started: boolean;
  result: SaveAttemptResult | null;
}): () => void {
  const sent = useRef(new Set<string>());
  const send = (event: "first_puzzle_started" | "first_puzzle_solved" | "first_puzzle_quit") => {
    if (!first || !level || sent.current.has(event)) return;
    sent.current.add(event);
    track(event, { level });
  };
  useEffect(() => {
    if (started) send("first_puzzle_started");
    if (result && !result.quit) send("first_puzzle_solved");
  });
  return () => send("first_puzzle_quit");
}
