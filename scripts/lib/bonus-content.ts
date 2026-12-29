import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "../../src/lib/database.types.ts";

type GameType = Database["public"]["Enums"]["bonus_game_type"];
type GameRow = Database["public"]["Tables"]["bonus_games"]["Insert"];

/**
 * Writes the bonus games of these types (specs/036-bonus-games). A game that is there keeps its id, as
 * its source_key is the same; one that is not in the list any more is turned off, not deleted, so a
 * player who has it on a wheel keeps it. Returns the keys turned off.
 */
export async function saveBonusGames(client: SupabaseClient, types: readonly GameType[], games: GameRow[]): Promise<string[]> {
  const saved = await client.from("bonus_games").upsert(
    games.map((game) => ({ ...game, is_active: true })),
    { onConflict: "source_key" },
  );
  if (saved.error) throw saved.error;

  const { data, error } = await client.from("bonus_games").select("source_key").in("type", types).eq("is_active", true).returns<{ source_key: string }[]>();
  if (error) throw error;
  const kept = new Set(games.map((game) => game.source_key));
  const off = data.map((game) => game.source_key).filter((key) => !kept.has(key));
  if (off.length > 0) {
    const turnedOff = await client.from("bonus_games").update({ is_active: false }).in("source_key", off);
    if (turnedOff.error) throw turnedOff.error;
  }
  return off;
}

export const isText = (value: unknown): value is string => typeof value === "string" && value.trim() !== "";

/** Checks every entry of a hand-edited list with `check`, which throws; all the problems come in one error. */
export function checkEntries<Entry extends { key: string }>(file: string, entries: Entry[], check: (entry: Entry) => void): void {
  if (!Array.isArray(entries) || entries.length === 0) throw new Error(`${file} must be a list, with something in it`);
  const problems = entries.flatMap((entry) => {
    try {
      if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(entry.key ?? "")) throw new Error("key must be a-z, 0-9 and -");
      check(entry);
      return [];
    } catch (error) {
      return [`${entry.key ?? "?"}: ${error instanceof Error ? error.message : String(error)}`];
    }
  });
  if (new Set(entries.map((entry) => entry.key)).size < entries.length) problems.push("two entries have the same key");
  if (problems.length > 0) throw new Error(`${file}:\n  ${problems.join("\n  ")}`);
}
