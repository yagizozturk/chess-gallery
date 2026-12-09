// Sizes shared by the map screens.

/** Painting box for a frame of the given width, keeping the painting's aspect (clamped for layout). */
export function paintingBox(width: number, painting: { width: number; height: number }) {
  const aspect = Math.min(1.4, Math.max(0.65, painting.height / painting.width));
  return { width: Math.round(width), height: Math.round(width * aspect) };
}

/** Frame thickness used by PaintingFrame for a painting of this width. */
export function frameThickness(width: number): number {
  return Math.max(8, Math.round(width * 0.045));
}
