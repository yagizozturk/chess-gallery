// A figure's silhouette (map_figures.shape, from the picture's transparency by `npm run figure:sync`):
// a coarse grid over its box, rows from the top joined by '/', 0 empty and 1 drawn. The map fits the
// drawn part of each row beside the route (figureSpot in map-rows.ts) and wipes the wall's stars only
// around it (figures.ts), so a figure's empty corners may reach in beside the steps.

/** One row of the grid: the drawn part, as shares of the box's width (0: its left edge, 1: its right); null: empty. */
export type ShapeRow = { from: number; to: number } | null;

/** The whole box drawn: a Lottie, or a figure uploaded before shapes. */
export const FULL_SHAPE: readonly ShapeRow[] = [{ from: 0, to: 1 }];

/** The rows of a figure's shape; FULL_SHAPE when it has none or it does not read. */
export function shapeRows(shape: string | null | undefined): readonly ShapeRow[] {
  if (!shape || !/^[01]+(\/[01]+)*$/.test(shape)) return FULL_SHAPE;
  const rows = shape.split("/");
  if (!rows.every((row) => row.length === rows[0]!.length) || !shape.includes("1")) return FULL_SHAPE;
  return rows.map((row) => {
    const first = row.indexOf("1");
    return first < 0 ? null : { from: first / row.length, to: (row.lastIndexOf("1") + 1) / row.length };
  });
}
