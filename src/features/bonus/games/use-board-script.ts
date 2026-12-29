import { useCallback, useEffect, useMemo, useRef } from "react";

/** Waits for one step of a script: `await step(wait(300))`, `await step(board.playMove(uci))`. */
export type Step = <T>(work: Promise<T>) => Promise<T>;

export const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/**
 * The parts of a game that play by themselves: a list of waits and moves, one after the other. A script
 * ends where it is when another one starts, on stop() and when the screen goes: the step it is at never
 * comes back, so nothing after it runs.
 */
export function useBoardScript() {
  const run = useRef(0);
  const stop = useCallback(() => {
    run.current++;
  }, []);
  useEffect(() => stop, [stop]);
  const start = useCallback((script: (step: Step) => Promise<void>) => {
    const own = ++run.current;
    void script((work) => new Promise((resolve) => void work.then((value) => own === run.current && resolve(value))));
  }, []);
  return useMemo(() => ({ start, stop }), [start, stop]);
}
