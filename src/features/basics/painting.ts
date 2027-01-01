import type { PaintingInfo } from "@/api/types";

// =================================================================================================
// The painting of "Learn the Basics" (specs/038-learn-the-basics): bundled, so the lessons need no
// connection, and in no section of the map (not in assets/map/paintings.json: a test keeps it out). Cut
// from the museum's picture by `npm run basics:painting`.
//
// Its name and its artist are shown nowhere before the last lesson is done. They leave this file only
// through basicsPainting(true).
//
// The picture: The Metropolitan Museum of Art, Open Access (CC0), object 45434,
// https://www.metmuseum.org/art/collection/search/45434. The facts' sources:
// specs/032-painting-screens/facts-review.md.
// =================================================================================================

/** The pictures, by the address a JourneySection carries for them (image-source.ts turns it back into the file). */
export const BASICS_IMAGES: Readonly<Record<string, number>> = {
  "bundle:basics/full": require("../../../assets/basics/full.webp"),
  "bundle:basics/0": require("../../../assets/basics/0.webp"),
  "bundle:basics/1": require("../../../assets/basics/1.webp"),
  "bundle:basics/2": require("../../../assets/basics/2.webp"),
  "bundle:basics/3": require("../../../assets/basics/3.webp"),
  "bundle:basics/4": require("../../../assets/basics/4.webp"),
  "bundle:basics/5": require("../../../assets/basics/5.webp"),
  "bundle:basics/6": require("../../../assets/basics/6.webp"),
  "bundle:basics/7": require("../../../assets/basics/7.webp"),
  "bundle:basics/8": require("../../../assets/basics/8.webp"),
  "bundle:basics/9": require("../../../assets/basics/9.webp"),
  "bundle:basics/10": require("../../../assets/basics/10.webp"),
  "bundle:basics/11": require("../../../assets/basics/11.webp"),
  "bundle:basics/12": require("../../../assets/basics/12.webp"),
  "bundle:basics/13": require("../../../assets/basics/13.webp"),
  "bundle:basics/14": require("../../../assets/basics/14.webp"),
  "bundle:basics/15": require("../../../assets/basics/15.webp"),
  "bundle:basics/16": require("../../../assets/basics/16.webp"),
  "bundle:basics/17": require("../../../assets/basics/17.webp"),
  "bundle:basics/18": require("../../../assets/basics/18.webp"),
  "bundle:basics/19": require("../../../assets/basics/19.webp"),
  "bundle:basics/20": require("../../../assets/basics/20.webp"),
  "bundle:basics/21": require("../../../assets/basics/21.webp"),
  "bundle:basics/22": require("../../../assets/basics/22.webp"),
  "bundle:basics/23": require("../../../assets/basics/23.webp"),
};

export function basicsTileUrl(tile: number): string {
  return `bundle:basics/${tile}`;
}

/** full.webp's size: the frames take its shape. */
const SIZE = { id: "basics", width: 1500, height: 1008 } as const;

const REVEALED = {
  title: "The Great Wave off Kanagawa",
  artist: "Katsushika Hokusai",
  year: "c. 1830–1832",
  museum: "The Metropolitan Museum of Art, New York",
  facts: [
    { kind: "look", heading: "Find the tiny mountain", body: "Mount Fuji sits small and calm in the hollow of the giant wave." },
    { kind: "technique", heading: "A rare new blue", body: "It uses Prussian blue, a colour that had only just reached Japan. It was rare and expensive." },
    {
      kind: "matters",
      heading: "Japan's most famous print",
      body: "It is the most celebrated of all Japanese prints. In 1905 part of it was on the cover of Debussy's La Mer.",
    },
  ],
  full_image_url: "bundle:basics/full",
} satisfies Partial<PaintingInfo>;

/** The painting as a section carries it. Not finished: its shape only. */
export function basicsPainting(finished: boolean): PaintingInfo {
  return finished ? { ...SIZE, ...REVEALED } : SIZE;
}
