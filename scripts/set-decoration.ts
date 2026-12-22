/**
 * Puts a decoration at a bend of a section's route on the map, or takes it away.
 * To keep every section's decorations in one file, use assets/map/decorations.json and
 * `npm run decoration:sync` instead: it undoes what this sets by hand for the paintings it lists.
 *
 *   npm run decoration:set -- --section <section uuid> --bend <n> --file <path> --target local|remote
 *   npm run decoration:set -- --section <section uuid> --bend <n> --remove --target local|remote
 *
 *   --bend   0 = the first bend from the top (empty side on the right), 1 = the next (left)…
 *            A section of n steps has max(1, floor((n - 1) / 2)) bends: 3×3 → 4, 4×4 → 7.
 *   --file   .json  a Lottie animation (kind lottie)
 *            .png, .webp or .gif  a still or animated image (kind image). At most 2 MB.
 *
 * Nothing on a decoration may give the painting away.
 */
import { parseArgs } from "node:util";

import { bendCount, prepareDecoration, setDecoration } from "./lib/decoration.ts";
import { connect, parseTarget } from "./lib/supabase-target.ts";

const { values: args } = parseArgs({
  options: {
    section: { type: "string" },
    bend: { type: "string" },
    file: { type: "string" },
    remove: { type: "boolean", default: false },
    target: { type: "string", default: "local" },
  },
  strict: true,
});

async function main(): Promise<void> {
  if (!args.section || !/^[0-9a-f-]{36}$/i.test(args.section)) throw new Error("--section <section uuid> is required");
  const bend = Number(args.bend);
  if (args.bend === undefined || !Number.isInteger(bend) || bend < 0) throw new Error("--bend must be an integer >= 0");
  if (args.remove === (args.file !== undefined)) throw new Error("give either --file <path> or --remove");
  const upload = args.file ? prepareDecoration(args.file) : null;

  const { client } = connect(parseTarget(args.target));

  const { data: section, error: sectionError } = await client
    .from("sections")
    .select("grid_rows, grid_cols")
    .eq("id", args.section)
    .maybeSingle();
  if (sectionError) throw sectionError;
  if (!section) throw new Error(`section ${args.section} not found`);
  const bends = bendCount(section.grid_rows * section.grid_cols);
  if (bend >= bends) throw new Error(`a ${section.grid_rows}x${section.grid_cols} section has bends 0-${bends - 1}`);

  console.error(`bend ${bend} of ${args.section}: ${await setDecoration(client, args.section, bend, upload)}`);
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
