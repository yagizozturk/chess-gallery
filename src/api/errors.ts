import type { PostgrestError } from "@supabase/supabase-js";

/**
 * An RPC failure. `code` is the exception text the function raised (e.g. "onboarding_already_completed",
 * "no_guesses_left"); the SQLSTATE is kept in `sqlState`.
 */
export class RpcError extends Error {
  readonly code: string;
  readonly sqlState: string | undefined;

  constructor(error: PostgrestError) {
    super(error.message);
    this.name = "RpcError";
    this.code = error.message;
    this.sqlState = error.code;
  }
}

/** Answers the player can put right (the screen says how), and the attempt's own clock: not problems. */
const EXPECTED = new Set(["display_name_taken", "display_name_empty", "display_name_too_long", "attempt_expired"]);

export function isExpectedError(error: unknown): boolean {
  return error instanceof RpcError && EXPECTED.has(error.code);
}

/** Unwraps a PostgREST result, throwing RpcError on failure. */
export function unwrap<T>(result: { data: T; error: PostgrestError | null }): T {
  if (result.error) throw new RpcError(result.error);
  return result.data;
}
