/**
 * Puts the bonus wheels on the map (specs/036-bonus-games): every section gets one after each step that
 * src/features/bonus/wheel-places.ts names for its number of steps.
 *
 *   npm run bonus:wheels -- --target local|remote
 *
 * Run it again after adding sections. A wheel that stands elsewhere is removed, unless a player has spun it.
 */
import { parseArgs } from "node:util";

import { wheelPlaces } from "../src/features/bonus/wheel-places.ts";
import { connect, parseTarget } from "./lib/supabase-target.ts";

const { values: args } = parseArgs({ options: { target: { type: "string", default: "local" } }, strict: true });

type Section = {
  id: string;
  order_index: number;
  chapters: { count: number }[];
  bonus_wheels: { id: string; after_step: number; player_wheels: { count: number }[] }[];
};

async function main(): Promise<void> {
  const { client } = connect(parseTarget(args.target));
  const { data, error } = await client
    .from("sections")
    .select("id, order_index, chapters(count), bonus_wheels(id, after_step, player_wheels(count))")
    .order("order_index")
    .returns<Section[]>();
  if (error) throw error;

  const missing: { section_id: string; after_step: number }[] = [];
  const misplaced: string[] = [];
  for (const section of data) {
    const steps = section.chapters[0]?.count ?? 0;
    const places = wheelPlaces(steps);
    const standing = section.bonus_wheels;
    missing.push(
      ...places.filter((step) => !standing.some((wheel) => wheel.after_step === step)).map((after_step) => ({ section_id: section.id, after_step })),
    );
    const elsewhere = standing.filter((wheel) => !places.includes(wheel.after_step));
    const spun = elsewhere.filter((wheel) => (wheel.player_wheels[0]?.count ?? 0) > 0);
    misplaced.push(...elsewhere.filter((wheel) => !spun.includes(wheel)).map((wheel) => wheel.id));
    const kept = spun.length > 0 ? ` (kept, already spun: after ${spun.map((wheel) => wheel.after_step).join(", ")})` : "";
    console.error(`Section ${section.order_index}, ${steps} steps: after ${places.join(" and ") || "none"}${kept}`);
  }

  if (missing.length > 0) {
    const inserted = await client.from("bonus_wheels").insert(missing);
    if (inserted.error) throw inserted.error;
  }
  if (misplaced.length > 0) {
    const removed = await client.from("bonus_wheels").delete().in("id", misplaced);
    if (removed.error) throw removed.error;
  }
  console.error(`${missing.length} added, ${misplaced.length} removed`);
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
