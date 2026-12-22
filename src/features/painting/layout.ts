import { fitPainting } from "@/features/map/layout";

type Size = { width: number; height: number };

/** The gold frame (gold-frame.tsx): its gold edge and the cream mat inside, on each side. */
export const FRAME_GOLD = 6;
export const FRAME_MAT = 3;
export const FRAME_INSET = 2 * (FRAME_GOLD + FRAME_MAT);

/** A painting never shrinks below this on its long side: on a small screen the page scrolls instead. */
export const MIN_LONG_SIDE = 180;
/** Nor grows past this (a tablet). */
export const MAX_LONG_SIDE = 520;

/**
 * The painting's own size (inside the frame) on a painting screen: its whole shape, never cropped, as large
 * as the room allows. room: the space the frame may take, frame included. A room too small for MIN_LONG_SIDE
 * still gets it (the page scrolls), but never more than the room's width.
 */
export function paintingBox(painting: Size, room: Size): Size {
  const width = Math.max(1, room.width - FRAME_INSET);
  const height = Math.max(1, room.height - FRAME_INSET);
  const fitted = fitPainting(painting, width, height);
  const long = Math.max(fitted.width, fitted.height);
  if (long > MAX_LONG_SIDE) return fitPainting(painting, Math.min(width, MAX_LONG_SIDE), MAX_LONG_SIDE);
  if (long >= MIN_LONG_SIDE) return fitted;
  // Too little height: as tall as the minimum allows, as wide as the room allows.
  return fitPainting(painting, width, Math.max(height, MIN_LONG_SIDE));
}

/**
 * About how many lines a text takes at this font size in this width: a glyph averages a little over half the
 * font size, and wrapping at words wastes some. Enough to keep room for a title that wraps.
 */
export function estimateLines(text: string, fontSize: number, width: number): number {
  if (!text) return 0;
  return Math.max(1, Math.ceil((text.length * fontSize * 0.55) / Math.max(1, width)));
}
