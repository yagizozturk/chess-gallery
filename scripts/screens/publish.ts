/** The pictures of a flow, from the simulator's own size to docs/screens (npm run screens). */
import { mkdirSync, rmSync } from "node:fs";
import { join } from "node:path";

import sharp from "sharp";

import { FLOWS } from "./names.ts";

export const DOCS = "docs/screens";
/** Two pixels to a point: sharp enough for a board, light enough for the repo. */
const WIDTH = 804;
/** 256 colours are enough for one screen, without dithering: that leaves specks on the dark walls. */
const PICTURE = { palette: true, quality: 100, dither: 0, effort: 10 } as const;
/** A strip has every screen's colours: all of them are kept, and its screens are smaller. */
const STRIP_WIDTH = 603;
const STRIP = { compressionLevel: 9 } as const;

const escape = (text: string) => text.replaceAll("&", "&amp;").replaceAll("<", "&lt;");

/** The words in lines of at most `length` letters. */
function lines(text: string, length: number): string[] {
  const result: string[] = [];
  for (const word of text.split(" ")) {
    const last = result.at(-1);
    if (last !== undefined && last.length + word.length < length) result[result.length - 1] = `${last} ${word}`;
    else result.push(word);
  }
  return result;
}

/** The flow's pictures into docs/screens, and all of them side by side, named, in _akis.png. */
export async function publish(flow: string, shots: string): Promise<void> {
  const { title, shots: names } = FLOWS[flow]!;
  const folder = join(DOCS, flow);
  rmSync(folder, { recursive: true, force: true });
  mkdirSync(folder, { recursive: true });
  const [gap, top, bottom] = [48, 150, 142];
  const pictures: { input: Buffer; left: number; top: number }[] = [];
  const texts = [`<text x="${gap}" y="94" font-size="60">${escape(title)}</text>`];
  let height = 0;
  for (const [index, [shot, name]] of Object.entries(names).entries()) {
    const original = join(shots, flow, `${shot}.png`);
    await sharp(original).resize({ width: WIDTH }).removeAlpha().png(PICTURE).toFile(join(folder, `${shot}.png`));
    const picture = await sharp(original).resize({ width: STRIP_WIDTH }).removeAlpha().png().toBuffer();
    height = (await sharp(picture).metadata()).height;
    const left = gap + index * (STRIP_WIDTH + gap);
    pictures.push({ input: picture, left, top });
    lines(`${index + 1}. ${name}`, 27).forEach((line, row) =>
      texts.push(`<text x="${left + STRIP_WIDTH / 2}" y="${top + height + 56 + row * 46}" font-size="39" text-anchor="middle">${escape(line)}</text>`),
    );
  }
  const width = gap + pictures.length * (STRIP_WIDTH + gap);
  const total = top + height + bottom;
  const labels = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${total}" font-family="Helvetica Neue, Arial" font-weight="700" fill="#1b1b3a">${texts.join("")}</svg>`;
  await sharp({ create: { width, height: total, channels: 3, background: "#f3f1fa" } })
    .composite([...pictures, { input: Buffer.from(labels), left: 0, top: 0 }])
    .png(STRIP)
    .toFile(join(folder, "_akis.png"));
}
