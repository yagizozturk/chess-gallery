import { describe, expect, it, jest } from "@jest/globals";

import { basicsSection, FINISHED_BASICS } from "@/features/basics/basics-section";
import { BASICS_TILES } from "@/features/basics/grid";
import { LESSONS, PIECE_MISTAKES } from "@/features/basics/lessons";
import { BASICS_IMAGES, basicsPainting, basicsTileUrl } from "@/features/basics/painting";
import { imageSource } from "@/features/map/image-source";
import { FACT_LIMITS, factProblems } from "@/features/painting/fact-rules";
import notices from "@/features/licenses/notices.json";
import { en } from "@/i18n/en";

// The painting of the lessons (specs/038-learn-the-basics): bundled, nowhere else in the game, and nameless
// until the last lesson is done.

/** Node's file system, typed by hand: the app's types know no Node. Paths from the repository's root. */
const { readdirSync, readFileSync, statSync } = jest.requireActual("node:fs") as {
  readdirSync: (folder: string, options?: { recursive: boolean }) => string[];
  readFileSync: (file: string, encoding: "utf8") => string;
  statSync: (file: string) => { size: number };
};

const NAME = /great wave|kanagawa|hokusai|fuji/i;
const ids = LESSONS.map(({ id }) => id);

describe("its pictures", () => {
  it("are in the app: 24 tiles and the whole", () => {
    expect(Object.keys(BASICS_IMAGES).sort()).toEqual(
      [...Array.from({ length: BASICS_TILES }, (_, tile) => basicsTileUrl(tile)), FINISHED_BASICS.painting.full_image_url!].sort(),
    );
    for (const url of Object.keys(BASICS_IMAGES)) expect(imageSource(url)).toBe(BASICS_IMAGES[url]);
  });

  it("leave every other picture's address alone", () => {
    expect(imageSource("https://x/a.webp?token=1")).toEqual({ uri: "https://x/a.webp?token=1", cacheKey: "https://x/a.webp" });
  });

  it("are small: under 1.5 MB together", () => {
    const files = readdirSync("assets/basics");
    expect(files).toHaveLength(BASICS_TILES + 1);
    expect(files.reduce((sum, file) => sum + statSync(`assets/basics/${file}`).size, 0)).toBeLessThan(1.5 * 1024 * 1024);
  });

  it("are in no other section of the map", () => {
    expect(readFileSync("assets/map/paintings.json", "utf8")).not.toMatch(NAME);
  });
});

describe("its name", () => {
  it("is not in the section before the last lesson, and there with it", () => {
    for (let done = 0; done < ids.length; done++) expect(JSON.stringify(basicsSection(ids.slice(0, done)))).not.toMatch(NAME);
    expect(basicsSection(ids).painting.title).toBe("The Great Wave off Kanagawa");
    expect(basicsSection(ids).painting.artist).toBe("Katsushika Hokusai");
  });

  it("is in no text of the lessons, the app or its licences", () => {
    expect(JSON.stringify([LESSONS, PIECE_MISTAKES, en.basics, en.share, en.levels, notices.art])).not.toMatch(NAME);
  });

  it("is written in one file of the app: not among the names players are given either", () => {
    const files = ["src", "app"].flatMap((root) => readdirSync(root, { recursive: true }).map((file) => `${root}/${file}`));
    const code = files.filter((file) => /\.tsx?$/.test(file) && !file.includes("__tests__"));
    expect(code.length).toBeGreaterThan(100);
    expect(code.filter((file) => /great wave|hokusai/i.test(readFileSync(file, "utf8")))).toEqual(["src/features/basics/painting.ts"]);
  });
});

describe("its facts", () => {
  const facts = basicsPainting(true).facts!;

  it("follow the rules every painting's facts follow", () => {
    expect(facts.length).toBeGreaterThanOrEqual(FACT_LIMITS.min);
    expect(facts.length).toBeLessThanOrEqual(FACT_LIMITS.max);
    expect(facts.flatMap((fact) => factProblems(fact))).toEqual([]);
    expect(facts.map((fact) => fact.kind)).toEqual(["look", "technique", "matters"]);
  });
});
