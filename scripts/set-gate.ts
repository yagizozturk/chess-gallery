/**
 * Puts a gate (a full-width picture, such as a museum entrance) under a section's first step on the map,
 * or takes it away.
 *
 *   npm run gate:set -- --section <section uuid> --file <path> --target local|remote
 *   npm run gate:set -- --section <section uuid> --remove --target local|remote
 *
 *   --file   .png, .webp or .gif  a still or animated image (kind image)
 *            .svg                  turned into a PNG GATE_WIDTH px wide first (kind image)
 *            .json                 a Lottie animation (kind lottie)
 *            At most 2 MB once ready to upload.
 *
 * The map gives the gate the screen's width and keeps its proportions, read from the file here.
 * The file goes to the public decorations bucket at {section_id}/gate-{hash}.{ext}: a new file gets
 * a new path, so devices never show a cached old one. The older file is then removed.
 * Nothing on a gate may give the painting away.
 */
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { extname } from "node:path";
import { parseArgs } from "node:util";

import sharp from "sharp";

import { connect, parseTarget } from "./lib/supabase-target.ts";

const BUCKET = "decorations";
const MAX_BYTES = 2 * 1024 * 1024;
/** An SVG becomes a PNG this wide: the widest phone screen at @3x. */
const GATE_WIDTH = 1290;
const TYPES: Record<string, { kind: "lottie" | "image"; mime: string }> = {
  ".json": { kind: "lottie", mime: "application/json" },
  ".png": { kind: "image", mime: "image/png" },
  ".webp": { kind: "image", mime: "image/webp" },
  ".gif": { kind: "image", mime: "image/gif" },
};

const { values: args } = parseArgs({
  options: {
    section: { type: "string" },
    file: { type: "string" },
    remove: { type: "boolean", default: false },
    target: { type: "string", default: "local" },
  },
  strict: true,
});

type Upload = { bytes: Buffer; ext: string; aspect: number };

/** The file as it will be uploaded, with its height / width. */
async function prepare(file: string): Promise<Upload> {
  let ext = extname(file).toLowerCase();
  let bytes = readFileSync(file);

  if (ext === ".svg") {
    bytes = await sharp(bytes, { density: 300 }).resize({ width: GATE_WIDTH }).png().toBuffer();
    ext = ".png";
  }
  const type = TYPES[ext];
  if (!type) throw new Error(`--file must be one of .svg, ${Object.keys(TYPES).join(", ")}`);
  if (bytes.byteLength > MAX_BYTES) throw new Error(`${file} is over 2 MB`);

  let width: number | undefined;
  let height: number | undefined;
  if (type.kind === "lottie") {
    const json = JSON.parse(bytes.toString("utf8")) as Record<string, unknown>;
    if (!("v" in json) || !Array.isArray(json.layers)) throw new Error(`${file} is not a Lottie animation`);
    width = Number(json.w);
    height = Number(json.h);
  } else {
    ({ width, height } = await sharp(bytes).metadata());
  }
  if (!width || !height) throw new Error(`could not read the size of ${file}`);
  const aspect = Math.round((height / width) * 10000) / 10000;
  if (aspect > 4) throw new Error(`${file} is more than 4 times as tall as it is wide`);
  return { bytes, ext, aspect };
}

async function main(): Promise<void> {
  if (!args.section || !/^[0-9a-f-]{36}$/i.test(args.section)) throw new Error("--section <section uuid> is required");
  if (args.remove === (args.file !== undefined)) throw new Error("give either --file <path> or --remove");

  const upload = args.file ? await prepare(args.file) : null;
  const { client } = connect(parseTarget(args.target));

  const { data: section, error: sectionError } = await client.from("sections").select("id").eq("id", args.section).maybeSingle();
  if (sectionError) throw sectionError;
  if (!section) throw new Error(`section ${args.section} not found`);

  const { data: old, error: oldError } = await client
    .from("section_gates")
    .select("storage_path")
    .eq("section_id", args.section)
    .maybeSingle();
  if (oldError) throw oldError;

  let path: string | null = null;
  if (upload) {
    const type = TYPES[upload.ext]!;
    const hash = createHash("sha256").update(upload.bytes).digest("hex").slice(0, 10);
    path = `${args.section}/gate-${hash}${upload.ext}`;
    const { error: uploadError } = await client.storage
      .from(BUCKET)
      .upload(path, upload.bytes, { contentType: type.mime, cacheControl: "31536000", upsert: true });
    if (uploadError) throw uploadError;

    const { error: upsertError } = await client
      .from("section_gates")
      .upsert({ section_id: args.section, kind: type.kind, storage_path: path, aspect: upload.aspect });
    if (upsertError) throw upsertError;
    console.error(`gate of ${args.section} → ${BUCKET}/${path} (${type.kind}, height/width ${upload.aspect})`);
  } else {
    const { error: deleteError } = await client.from("section_gates").delete().eq("section_id", args.section);
    if (deleteError) throw deleteError;
    console.error(old ? `${args.section} has no gate now` : `${args.section} had no gate`);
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
