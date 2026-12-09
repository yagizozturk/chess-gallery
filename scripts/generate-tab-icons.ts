/**
 * Renders the tab bar icons as pre-coloured PNGs (assets/tab-icons/{name}-{state}[@2x|@3x].png).
 *
 *   npx tsx scripts/generate-tab-icons.ts
 *
 * Why PNGs: the iOS 26 glass tab bar ignores the unselected icon colour of UITabBarAppearance, so the
 * colours are baked in and the icons use renderingMode "original". Colours come from src/theme.ts
 * (kept in step by hand: navySoft for default, goldDark/goldLight for selected). Replace the SVGs
 * below with the illustrator's artwork later; the file names stay the same.
 */
import { mkdirSync } from "node:fs";

import sharp from "sharp";

const OUT_DIR = "assets/tab-icons";
const SIZE_PT = 26;
const COLORS = {
  default: { stroke: "#2B3A5C", fill: "none" },
  selected: { stroke: "#8C6B22", fill: "#D9BF7A" },
} as const;

// 24x24 line drawings, round joins: a folded map, a picture frame, a trophy, a visitor bust.
const ICONS: Record<string, (c: { stroke: string; fill: string }) => string> = {
  map: (c) => `
    <path d="M3 6.2 9 3.6l6 2.6 6-2.6v14.2l-6 2.6-6-2.6-6 2.6z" fill="${c.fill}"/>
    <path d="M3 6.2 9 3.6l6 2.6 6-2.6v14.2l-6 2.6-6-2.6-6 2.6zM9 3.6v14.2M15 6.2v14.2"/>`,
  gallery: (c) => `
    <rect x="2.8" y="4" width="18.4" height="16" rx="1.4" fill="${c.fill}"/>
    <rect x="2.8" y="4" width="18.4" height="16" rx="1.4"/>
    <rect x="6" y="7.2" width="12" height="9.6" rx=".6" fill="#FBF7EE"/>
    <path d="m6.6 16 3.4-3.8 2.5 2.4 2-2 3 3.4"/>
    <circle cx="9.2" cy="9.8" r="1"/>`,
  leaderboard: (c) => `
    <path d="M7 4h10v4.2a5 5 0 0 1-10 0z" fill="${c.fill}"/>
    <path d="M7 4h10v4.2a5 5 0 0 1-10 0zM7 6H4.6a2.6 2.6 0 0 0 3 3.6M17 6h2.4a2.6 2.6 0 0 1-3 3.6M12 13.2v3.3M8.6 20.2h6.8M9.6 16.5h4.8v3.7H9.6z"/>`,
  profile: (c) => `
    <circle cx="12" cy="8.4" r="3.6" fill="${c.fill}"/>
    <path d="M5 20.4a7 7 0 0 1 14 0z" fill="${c.fill}"/>
    <circle cx="12" cy="8.4" r="3.6"/>
    <path d="M5 20.4a7 7 0 0 1 14 0z"/>`,
};

function svg(body: string, stroke: string): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="${stroke}"
    stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;
}

async function main(): Promise<void> {
  mkdirSync(OUT_DIR, { recursive: true });
  for (const [name, draw] of Object.entries(ICONS)) {
    for (const [state, color] of Object.entries(COLORS)) {
      const source = Buffer.from(svg(draw(color), color.stroke));
      for (const scale of [1, 2, 3]) {
        const suffix = scale === 1 ? "" : `@${scale}x`;
        const px = SIZE_PT * scale;
        await sharp(source, { density: 72 * scale * (SIZE_PT / 24) })
          .resize(px, px)
          .png()
          .toFile(`${OUT_DIR}/${name}-${state}${suffix}.png`);
      }
    }
  }
  console.error(`Wrote ${Object.keys(ICONS).length * 2 * 3} icons to ${OUT_DIR}/`);
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
