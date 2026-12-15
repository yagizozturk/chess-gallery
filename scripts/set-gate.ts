/**
 * Puts a gate (a full-width picture, such as a museum entrance) under a section's first step on the map,
 * or takes it away.
 *
 *   npm run gate:set -- --section <section uuid> --file <path> --target local|remote
 *   npm run gate:set -- --section <section uuid> --remove --target local|remote
 *
 *   --file   .png, .webp or .gif  a still or animated image (kind image)
 *            .svg                  turned into a PNG 1290 px wide first (kind image)
 *            .json                 a Lottie animation (kind lottie)
 *            At most 2 MB once ready to upload.
 *
 * The map gives the gate the screen's width and keeps its proportions, read from the file here.
 * Nothing on a gate may give the painting away. To keep every section's gate in one file instead,
 * use assets/map/gates.json and `npm run gate:sync` (scripts/sync-gates.ts).
 */
import { parseArgs } from "node:util";

import { prepareGate, setGate } from "./lib/gate.ts";
import { connect, parseTarget } from "./lib/supabase-target.ts";

const { values: args } = parseArgs({
  options: {
    section: { type: "string" },
    file: { type: "string" },
    remove: { type: "boolean", default: false },
    target: { type: "string", default: "local" },
  },
  strict: true,
});

async function main(): Promise<void> {
  if (!args.section || !/^[0-9a-f-]{36}$/i.test(args.section)) throw new Error("--section <section uuid> is required");
  if (args.remove === (args.file !== undefined)) throw new Error("give either --file <path> or --remove");

  const upload = args.file ? await prepareGate(args.file) : null;
  const { client } = connect(parseTarget(args.target));

  const { data: section, error: sectionError } = await client.from("sections").select("id").eq("id", args.section).maybeSingle();
  if (sectionError) throw sectionError;
  if (!section) throw new Error(`section ${args.section} not found`);

  console.error(`gate of ${args.section}: ${await setGate(client, args.section, upload)}`);
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
