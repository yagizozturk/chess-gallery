import sharp from "sharp";

export type CutOptions = { image: string; rows: number; cols: number; maxSide: number; quality: number };
export type CutPainting = { width: number; height: number; full: Buffer; tiles: Buffer[] };

/**
 * A painting resized (long side maxSide px, never enlarged) and cut into a grid, row-major, tile 0 at the
 * top left, all as WebP. Tile edges are rounded to whole pixels, so neighbouring tiles may differ by 1 px;
 * the app lays them out the same way (tile-mosaic.tsx).
 */
export async function cutPainting({ image, rows, cols, maxSide, quality }: CutOptions): Promise<CutPainting> {
  // Resize once; every tile is cut from this image.
  const { data: resized, info } = await sharp(image)
    .rotate() // apply EXIF orientation
    .resize({ width: maxSide, height: maxSide, fit: "inside", withoutEnlargement: true })
    .toBuffer({ resolveWithObject: true });
  const { width, height } = info;

  const tiles: Buffer[] = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const left = Math.round((c * width) / cols);
      const top = Math.round((r * height) / rows);
      const right = Math.round(((c + 1) * width) / cols);
      const bottom = Math.round(((r + 1) * height) / rows);
      tiles.push(
        await sharp(resized)
          .extract({ left, top, width: right - left, height: bottom - top })
          .webp({ quality })
          .toBuffer(),
      );
    }
  }
  return { width, height, full: await sharp(resized).webp({ quality }).toBuffer(), tiles };
}
