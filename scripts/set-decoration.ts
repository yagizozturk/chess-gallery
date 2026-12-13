/**
 * Puts a decoration at a bend of a section's route on the map, or takes it away.
 *
 *   npm run decoration:set -- --section <section uuid> --bend <n> --file <path> --target local|remote
 *   npm run decoration:set -- --section <section uuid> --bend <n> --remove --target local|remote
 *
 *   --bend   0 = the first bend from the top (empty side on the right), 1 = the next (left)…
 *            A section of n steps has max(1, floor((n - 1) / 2)) bends: 3×3 → 4, 4×4 → 7.
 *   --file   .json  a Lottie animation (kind lottie)
 *            .png, .webp or .gif  a still or animated image (kind image). At most 2 MB.
 *
 * The file goes to the public decorations bucket at {section_id}/{bend}-{hash}.{ext}: a new file gets
 * a new path, so devices never show a cached old one. The bend's older file is then removed.
 * Nothing on a decoration may give the painting away.
 */
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { extname } from "node:path";
import { parseArgs } from "node:util";

import { connect, parseTarget } from "./lib/supabase-target.ts";

const BUCKET = "decorations";
const MAX_BYTES = 2 * 1024 * 1024;
const TYPES: Record<string, { kind: "lottie" | "image"; mime: string }> = {
  ".json": { kind: "lottie", mime: "application/json" },
  ".png": { kind: "image", mime: "image/png" },
  ".webp": { kind: "image", mime: "image/webp" },
  ".gif": { kind: "image", mime: "image/gif" },
};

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

/** As bendLengths in src/features/map/map-rows.ts (2 steps per bend, the top one 3 when they do not pair up). */
function bendCount(steps: number): number {
  return Math.max(1, Math.floor((steps - 1) / 2));
}

async function main(): Promise<void> {
  if (!args.section || !/^[0-9a-f-]{36}$/i.test(args.section)) throw new Error("--section <section uuid> is required");
  const bend = Number(args.bend);
  if (args.bend === undefined || !Number.isInteger(bend) || bend < 0) throw new Error("--bend must be an integer >= 0");
  if (args.remove === (args.file !== undefined)) throw new Error("give either --file <path> or --remove");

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

  const { data: old, error: oldError } = await client
    .from("section_decorations")
    .select("storage_path")
    .eq("section_id", args.section)
    .eq("bend", bend)
    .maybeSingle();
  if (oldError) throw oldError;

  let path: string | null = null;
  if (args.file) {
    const ext = extname(args.file).toLowerCase();
    const type = TYPES[ext];
    if (!type) throw new Error(`--file must be one of ${Object.keys(TYPES).join(", ")}`);
    const bytes = readFileSync(args.file);
    if (bytes.byteLength > MAX_BYTES) throw new Error(`${args.file} is over 2 MB`);
    if (type.kind === "lottie") {
      const json = JSON.parse(bytes.toString("utf8")) as Record<string, unknown>;
      if (!("v" in json) || !Array.isArray(json.layers)) throw new Error(`${args.file} is not a Lottie animation`);
    }

    const hash = createHash("sha256").update(bytes).digest("hex").slice(0, 10);
    path = `${args.section}/${bend}-${hash}${ext}`;
    const { error: uploadError } = await client.storage
      .from(BUCKET)
      .upload(path, bytes, { contentType: type.mime, cacheControl: "31536000", upsert: true });
    if (uploadError) throw uploadError;

    const { error: upsertError } = await client
      .from("section_decorations")
      .upsert({ section_id: args.section, bend, kind: type.kind, storage_path: path });
    if (upsertError) throw upsertError;
    console.error(`bend ${bend} of ${args.section} → ${BUCKET}/${path} (${type.kind})`);
  } else {
    const { error: deleteError } = await client
      .from("section_decorations")
      .delete()
      .eq("section_id", args.section)
      .eq("bend", bend);
    if (deleteError) throw deleteError;
    console.error(old ? `bend ${bend} of ${args.section} is empty now` : `bend ${bend} of ${args.section} was already empty`);
  }

  if (old && old.storage_path !== path) {
    const { error: removeError } = await client.storage.from(BUCKET).remove([old.storage_path]);
    if (removeError) console.error(`could not remove the old file ${old.storage_path}: ${removeError.message}`);
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
