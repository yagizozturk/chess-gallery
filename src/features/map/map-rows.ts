import type { Journey, JourneySection, SectionChapter } from "@/api/types";
import { FULL_SHAPE, type ShapeRow } from "@/features/map/figure-shape";

// The map as one flat list, in the order it is seen from the top: the last section first. A section is
// climbed from the bottom: its first step is its lowest row, its final step (the painting) its highest,
// under the first step stands its gate (most sections have none), and under that the line where the
// section starts, with its number and name. Every row's height is known up front, so the list can jump
// straight to any step.

/** Distance between two steps. */
export const STEP_HEIGHT = 128;
/** The final step's row: the painting in its frame, with room above it before the next section. */
export const FINAL_HEIGHT = 176;
/** Middle of the painting, from the top of its row. */
export const FINAL_CENTER = 96;
/** The line where a section starts, with "SECTION n" and its name, at the bottom of the section. */
export const DIVIDER_HEIGHT = 136;

/** Width of a step's button. */
export const STEP_SIZE = 68;
/** The painting on the final step: the largest canvas, and the frame around it. */
export const FINAL_CANVAS = { maxWidth: 96, maxHeight: 112, frame: 8 };
/** Half the height of the painting with its frame at the most, for the path to keep clear of. */
const FINAL_REACH = FINAL_CANVAS.maxHeight / 2 + FINAL_CANVAS.frame;

/** centerY: middle of the step, from the top of the row. */
type RowPlace = { key: string; sectionIndex: number; offset: number; height: number; centerY: number };
/** slot: the step's place in its section counted from the top (0: the final step). */
export type StepRow = RowPlace & { type: "step"; stepIndex: number; slot: number };
export type GateRow = RowPlace & { type: "gate" };
export type DividerRow = RowPlace & { type: "divider" };
export type MapRow = StepRow | GateRow | DividerRow;

/** The gate's height on a screen this wide. */
export function gateHeight(aspect: number, width: number): number {
  return Math.round(aspect * width);
}

export function buildMapRows(sections: JourneySection[], width: number): MapRow[] {
  const rows: MapRow[] = [];
  let offset = 0;
  const push = (row: Omit<StepRow, "offset"> | Omit<GateRow, "offset"> | Omit<DividerRow, "offset">) => {
    rows.push({ ...row, offset } as MapRow);
    offset += row.height;
  };
  for (let sectionIndex = sections.length - 1; sectionIndex >= 0; sectionIndex--) {
    const section = sections[sectionIndex]!;
    const steps = section.chapters.length;
    for (let slot = 0; slot < steps; slot++) {
      const stepIndex = steps - 1 - slot;
      const final = slot === 0;
      push({
        type: "step",
        key: section.chapters[stepIndex]!.chapter_id,
        sectionIndex,
        stepIndex,
        slot,
        height: final ? FINAL_HEIGHT : STEP_HEIGHT,
        centerY: final ? FINAL_CENTER : STEP_HEIGHT / 2,
      });
    }
    const gate = section.gate;
    if (gate) {
      const height = gateHeight(gate.aspect, width);
      push({ type: "gate", key: `${section.section_id}:gate`, sectionIndex, height, centerY: height / 2 });
    }
    push({ type: "divider", key: `${section.section_id}:divider`, sectionIndex, height: DIVIDER_HEIGHT, centerY: DIVIDER_HEIGHT / 2 });
  }
  return rows;
}

/**
 * The step the map points the player to: the next one in the section being played. With every section
 * finished, the first step left open in a painting that was guessed early. null: nothing left to play.
 */
export function currentChapterId(journey: Journey): string | null {
  const focus = journey.sections.find((section) => section.section_id === journey.focus_section_id);
  return focus?.next_chapter_id ?? journey.sections.find((section) => section.next_chapter_id)?.next_chapter_id ?? null;
}

/**
 * completed; current: the one the map points to; open: also playable (a guessed painting's next step,
 * while the map already points to the next section); locked.
 */
export type StepState = "completed" | "current" | "open" | "locked";

export function stepState(chapter: SectionChapter, section: JourneySection, currentId: string | null): StepState {
  if (chapter.completed) return "completed";
  if (chapter.chapter_id === currentId) return "current";
  return chapter.chapter_id === section.next_chapter_id ? "open" : "locked";
}

/** The row at y (from the top of the list), the first or last one past the ends. */
export function rowIndexAt(rows: MapRow[], y: number): number {
  let low = 0;
  let high = rows.length - 1;
  while (low < high) {
    const middle = Math.ceil((low + high) / 2);
    if (rows[middle]!.offset <= y) low = middle;
    else high = middle - 1;
  }
  return low;
}

/** The section in the middle of the visible part of the list: the one the band at the top is about. */
export function sectionAt(rows: MapRow[], scrollY: number, visibleHeight: number): number {
  return rows.length === 0 ? 0 : rows[rowIndexAt(rows, scrollY + visibleHeight / 2)]!.sectionIndex;
}

/** Where a step is when it is off screen; null while it can be seen. */
export function stepDirection(row: MapRow, y: number, visibleHeight: number): "up" | "down" | null {
  const middle = row.offset + row.centerY;
  if (middle < y) return "up";
  return middle > y + visibleHeight ? "down" : null;
}

// The route: an S of round, full bends, the first (from the top) to the left. Every section starts and
// ends in the middle, and a bend takes two steps: out to the side and back to the middle. A bend is half
// an ellipse: the path leaves a middle step sideways and passes the side step going straight down, so it
// bulges out. When the steps do not pair up, the top bend takes three, its two steps leaning a little less.

/** How many steps each bend of the route takes, from the top. */
function bendLengths(steps: number): number[] {
  const between = steps - 1;
  if (between < 2) return between === 1 ? [1] : [];
  const lengths = Array.from({ length: Math.floor(between / 2) }, () => 2);
  if (between % 2 === 1) lengths[0] = 3;
  return lengths;
}

/** How far a bend leans out from the middle. */
function bendDepth(width: number): number {
  return Math.min(110, width * 0.22);
}

/** How far out a bend is at u (0: where it starts, 1: where it ends), from 0 to 1 and back. */
function halfEllipse(u: number): number {
  const v = Math.min(1, Math.max(0, u));
  return 2 * Math.sqrt(v * (1 - v));
}

/** Horizontal centre of the step in this slot; between two slots, of the path joining them. */
export function stepCenterX(slot: number, steps: number, width: number): number {
  const lengths = bendLengths(steps);
  let start = 0;
  for (let bend = 0; bend < lengths.length; bend++) {
    const length = lengths[bend]!;
    if (slot <= start + length || bend === lengths.length - 1) {
      const lean = bend % 2 === 0 ? -1 : 1;
      return width / 2 + lean * bendDepth(width) * halfEllipse((slot - start) / length);
    }
    start += length;
  }
  return width / 2;
}

/** Top of a slot's row, from the top of its section. */
function slotTop(slot: number): number {
  return slot === 0 ? 0 : FINAL_HEIGHT + (slot - 1) * STEP_HEIGHT;
}

/** Middle of the step in this slot, from the top of its section; between two slots, of the path. */
function slotCenterY(slot: number): number {
  const below = Math.floor(slot);
  const center = (s: number) => (s === 0 ? FINAL_CENTER : slotTop(s) + STEP_HEIGHT / 2);
  return center(below) + (slot - below) * (center(below + 1) - center(below));
}

// The dotted path. Each step's row draws the dots down to the step below it: that step's row paints
// later, over the dots' far end, and its own button paints over their near end.

/** Width of a dot of the path. */
export const PATH_DOT = 11;
/** Dots between two steps, spread out evenly. */
export const DOTS_BETWEEN = 4;
/** Room between a button's edge and the middle of the nearest dot. */
const DOT_CLEARANCE = PATH_DOT / 2 + 5;
/** Below a step its side and shadow show too. */
const UNDER_STEP = 12;
/** The face of a step's button sits higher than the row's middle, by half its side (depth in path-button.tsx). */
const FACE_RISE = Math.round(STEP_SIZE * 0.12) / 2;
// Many: the path turns sharply where it leaves a middle step.
const SAMPLES = 64;

export type Dot = { x: number; y: number };

/** The dots from the step in this slot to the one under it, from the top of the slot's row; none for the lowest. */
export function pathDots(slot: number, steps: number, width: number): Dot[] {
  if (slot >= steps - 1) return [];
  const top = slotTop(slot);
  const points = Array.from({ length: SAMPLES + 1 }, (_, i) => {
    const t = slot + i / SAMPLES;
    return { x: stepCenterX(t, steps, width), y: slotCenterY(t) - top };
  });
  // Length along the path up to each sample.
  const along = [0];
  for (let i = 1; i < points.length; i++) {
    along.push(along[i - 1]! + Math.hypot(points[i]!.x - points[i - 1]!.x, points[i]!.y - points[i - 1]!.y));
  }
  const total = along[along.length - 1]!;
  const start = (slot === 0 ? FINAL_REACH : STEP_SIZE / 2 + UNDER_STEP) + DOT_CLEARANCE;
  const end = total - STEP_SIZE / 2 - FACE_RISE - DOT_CLEARANCE;
  if (end <= start) return [];
  const gap = (end - start) / (DOTS_BETWEEN - 1);

  return Array.from({ length: DOTS_BETWEEN }, (_, k) => {
    const at = start + k * gap;
    let i = 1;
    while (i < along.length - 1 && along[i]! < at) i++;
    const share = (at - along[i - 1]!) / (along[i]! - along[i - 1]! || 1);
    const a = points[i - 1]!;
    const b = points[i]!;
    return { x: a.x + share * (b.x - a.x), y: a.y + share * (b.y - a.y) };
  });
}

const MAX_DECORATION = 160;
const DECORATION_GAP = 12;

/** A square place for a decoration in the hollow of a bend. */
export type SidePlace = {
  side: "left" | "right";
  size: number;
  left: number;
  /** The slot whose row draws it, and its top in that row (negative: it reaches up over the rows above). */
  slot: number;
  top: number;
};

/** The box a step takes on the map, from the top of its section: the framed painting, or a button. */
function stepBox(slot: number, steps: number, width: number) {
  const x = stepCenterX(slot, steps, width);
  const y = slotCenterY(slot);
  const halfWidth = slot === 0 ? FINAL_CANVAS.maxWidth / 2 + FINAL_CANVAS.frame : STEP_SIZE / 2;
  const halfHeight = slot === 0 ? FINAL_REACH : STEP_SIZE / 2 + UNDER_STEP;
  return { left: x - halfWidth, right: x + halfWidth, top: y - halfHeight, bottom: y + halfHeight };
}

/**
 * One place per bend, from the top down, on the side the route leans away from, level with the middle
 * of the bend. It is as large as it can be (up to MAX_DECORATION) between the screen's edge and the
 * steps beside it. A place can be taller than a row; the lowest row it touches draws it, so it is not
 * left out while that row is on screen.
 */
export function sidePlaces(steps: number, width: number): SidePlace[] {
  const boxes = Array.from({ length: steps }, (_, slot) => stepBox(slot, steps, width));
  let start = 0;
  return bendLengths(steps).map((length, bend) => {
    const side = bend % 2 === 0 ? "right" : "left";
    const centerY = slotCenterY(start + length / 2);
    start += length;
    // The free width beside a place this tall: from the screen's edge to the nearest step level with it.
    const room = (size: number) => {
      const beside = boxes.filter(
        (box) => box.top < centerY + size / 2 + DECORATION_GAP && box.bottom > centerY - size / 2 - DECORATION_GAP,
      );
      return side === "right"
        ? width - Math.max(0, ...beside.map((box) => box.right))
        : Math.min(width, ...beside.map((box) => box.left));
    };
    let size = MAX_DECORATION;
    while (size > 0 && size > room(size) - 2 * DECORATION_GAP) size--;
    const inset = (room(size) - size) / 2;
    const bottom = centerY + size / 2;
    let slot = steps - 1;
    while (slot > 0 && slotTop(slot) >= bottom) slot--;
    return {
      side,
      size,
      left: side === "left" ? inset : width - inset - size,
      slot,
      top: centerY - size / 2 - slotTop(slot),
    };
  });
}

// A figure beside the route (figures.ts) takes its own shape, not a square place: in the hollow of its
// bend, as large as its drawn part (its silhouette, figure-shape.ts) fits between the screen's edges
// and the route (its steps and dots), up to MAX_FIGURE. Its empty corners may reach in beside the
// steps. It stands level with the middle of the bend, or up to FIGURE_DRIFT higher or lower when that
// lets it grow, in the middle of the free room across.

/** A figure's longer side at the most… */
export const MAX_FIGURE = 220;
/** …and a sky motif's: quieter, it fills a hollow without taking it over. */
export const MAX_SKY = 132;
/** Room a figure's drawn part keeps from the screen's edge… */
export const FIGURE_EDGE = 8;
/** …and from the route. */
export const FIGURE_GAP = 12;
/** How far a figure may stand above or below the middle of its bend. */
export const FIGURE_DRIFT = 32;

/** A figure's box; slot and top as in SidePlace. */
export type FigureSpot = { side: "left" | "right"; width: number; height: number; left: number; slot: number; top: number };

/** A step's box for a figure to keep clear of: a button's face sits higher, its side shows under it. */
function figureStepBox(slot: number, steps: number, width: number) {
  const box = stepBox(slot, steps, width);
  return slot === 0 ? box : { ...box, top: slotCenterY(slot) - STEP_SIZE / 2 - FACE_RISE };
}

type Rect = { left: number; right: number; top: number; bottom: number };

/** Every step and dot of a section, from the top of the section. */
function routeBoxes(steps: number, width: number): Rect[] {
  const boxes = Array.from({ length: steps }, (_, slot) => figureStepBox(slot, steps, width));
  for (let slot = 0; slot < steps; slot++) {
    for (const dot of pathDots(slot, steps, width)) {
      const y = slotTop(slot) + dot.y;
      boxes.push({ left: dot.x - PATH_DOT / 2, right: dot.x + PATH_DOT / 2, top: y - PATH_DOT / 2, bottom: y + PATH_DOT / 2 });
    }
  }
  return boxes;
}

/**
 * Where the figure of this bend stands (aspect: its height / width; shape: its rows, FULL_SHAPE for the
 * whole box; max: its longer side at the most); null if it does not fit at all.
 */
export function figureSpot(
  steps: number,
  width: number,
  bend: number,
  aspect = 1,
  shape: readonly ShapeRow[] = FULL_SHAPE,
  max = MAX_FIGURE,
): FigureSpot | null {
  const lengths = bendLengths(steps);
  if (bend >= lengths.length) return null;
  const side = bend % 2 === 0 ? "right" : "left";
  /** Halfway between the steps that end a bend. */
  const middle = (b: number) => {
    const start = lengths.slice(0, b).reduce((sum, length) => sum + length, 0);
    return (figureStepBox(start, steps, width).bottom + figureStepBox(start + lengths[b]!, steps, width).top) / 2;
  };
  const centerY = middle(bend);
  // Between the middles of the bends above and below, so it never meets the figure two bends away, on
  // the same side; and inside the section's steps: the rows around it (a gate, a section's line) are
  // drawn over it.
  const ceiling = bend > 0 ? middle(bend - 1) : 0;
  const floor = bend < lengths.length - 1 ? middle(bend + 1) : slotTop(steps - 1) + STEP_HEIGHT;
  const reach = max / 2 + FIGURE_DRIFT + FIGURE_GAP;
  const boxes = routeBoxes(steps, width).filter((box) => box.bottom > centerY - reach && box.top < centerY + reach);
  const drifts = [0];
  for (let d = 2; d <= FIGURE_DRIFT; d += 2) drifts.push(d, -d);

  /** The figure with this longer side, where it fits nearest the middle of the bend; null if nowhere. */
  const place = (size: number): FigureSpot | null => {
    const boxWidth = Math.round(aspect > 1 ? size / aspect : size);
    const boxHeight = Math.round(aspect > 1 ? size : size * aspect);
    const rowHeight = boxHeight / shape.length;
    for (const drift of drifts) {
      const top = Math.round(centerY + drift - boxHeight / 2);
      if (top < ceiling || top + boxHeight > floor) continue;
      // The box's left edge: from lo to hi, every drawn row clear of the edge and the route beside it.
      let lo = 0;
      let hi = width - boxWidth;
      shape.forEach((row, r) => {
        if (!row) return;
        const rowTop = top + r * rowHeight - FIGURE_GAP;
        const rowBottom = top + (r + 1) * rowHeight + FIGURE_GAP;
        const beside = boxes.filter((box) => box.top < rowBottom && box.bottom > rowTop);
        if (side === "right") {
          lo = Math.max(lo, Math.max(0, ...beside.map((box) => box.right)) + FIGURE_GAP - row.from * boxWidth);
          hi = Math.min(hi, width - FIGURE_EDGE - row.to * boxWidth);
        } else {
          lo = Math.max(lo, FIGURE_EDGE - row.from * boxWidth);
          hi = Math.min(hi, Math.min(width, ...beside.map((box) => box.left)) - FIGURE_GAP - row.to * boxWidth);
        }
      });
      const from = Math.ceil(lo);
      const to = Math.floor(hi);
      if (from > to) continue;
      const bottom = top + boxHeight;
      let slot = steps - 1;
      while (slot > 0 && slotTop(slot) >= bottom) slot--;
      return { side, width: boxWidth, height: boxHeight, left: Math.min(to, Math.max(from, Math.round((lo + hi) / 2))), slot, top: top - slotTop(slot) };
    }
    return null;
  };

  // The largest size that fits: a smaller figure fits wherever a larger one does.
  let best = place(1);
  if (!best) return null;
  let fits = 1;
  let fails = max + 1;
  while (fails - fits > 1) {
    const size = Math.floor((fits + fails) / 2);
    const spot = place(size);
    if (spot) {
      fits = size;
      best = spot;
    } else fails = size;
  }
  return best;
}
