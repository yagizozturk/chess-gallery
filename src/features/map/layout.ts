type Size = { width: number; height: number };

/** The largest box with the painting's proportions that fits in maxWidth × maxHeight. */
export function fitPainting(painting: Size, maxWidth: number, maxHeight: number): Size {
  const scale = Math.min(maxWidth / painting.width, maxHeight / painting.height);
  return { width: Math.round(painting.width * scale), height: Math.round(painting.height * scale) };
}
