import type { Journey, JourneySection, SectionChapter, SectionWheel } from "@/api/types";
import { FULL_SHAPE, type ShapeRow } from "@/features/map/figure-shape";

// The map as one flat list, in the order it is seen from the top: the last section first. A section is
// climbed from the bottom: its first step is its lowest row, its final step (the painting) its highest,
// under the first step stands its gate (most sections have none), and under that the line where the
// section starts, with its number and name. A wheel (specs/036-bonus-games) is a point of the route of its
// own, right above the step that opens it. Every row's height is known up front, so the list can jump
// straight to any step.

/** Distance between two steps: close, like Duolingo's path, a short gap between two buttons. */
export const STEP_HEIGHT = 96;
/** The final step's row: the painting in its frame, with room above it before the next section. */
export const FINAL_HEIGHT = 176;
/** Middle of the painting, from the top of its row. */
export const FINAL_CENTER = 96;
/** The line where a section starts, with "SECTION n" and its name, at the bottom of the section. */
export const DIVIDER_HEIGHT = 136;

/** Width of a step's button. */
export const STEP_SIZE = 68;
/** Width of a wheel. */
export const WHEEL_SIZE = 76;
/** The painting on the final step: the largest canvas, and the frame around it. */
export const FINAL_CANVAS = { maxWidth: 96, maxHeight: 112, frame: 8 };
/** Half the height of the painting with its frame at the most, for the decorations to keep clear of. */
const FINAL_REACH = FINAL_CANVAS.maxHeight / 2 + FINAL_CANVAS.frame;

/** centerY: middle of the step, from the top of the row. */
type RowPlace = { key: string; sectionIndex: number; offset: number; height: number; centerY: number };
/**
 * A point of the route. slot: its place in its section counted from the top (0: the final step); points: how
 * many the section has, its steps and its wheels: what the route's S is made of.
 */
type RoutePlace = RowPlace & { slot: number; points: number };
export type StepRow = RoutePlace & { type: "step"; stepIndex: number };
export type WheelRow = RoutePlace & { type: "wheel"; wheel: SectionWheel };
export type GateRow = RowPlace & { type: "gate" };
export type DividerRow = RowPlace & { type: "divider" };
export type MapRow = StepRow | WheelRow | GateRow | DividerRow;

/** The gate's height on a screen this wide. */
export function gateHeight(aspect: number, width: number): number {
  return Math.round(aspect * width);
}

export function buildMapRows(sections: JourneySection[], width: number): MapRow[] {
  const rows: MapRow[] = [];
  let offset = 0;
  const push = (row: Omit<StepRow, "offset"> | Omit<WheelRow, "offset"> | Omit<GateRow, "offset"> | Omit<DividerRow, "offset">) => {
    rows.push({ ...row, offset } as MapRow);
    offset += row.height;
  };
  for (let sectionIndex = sections.length - 1; sectionIndex >= 0; sectionIndex--) {
    const section = sections[sectionIndex]!;
    const steps = section.chapters.length;
    // Nothing stands above the final painting.
    const wheels = (section.wheels ?? []).filter((wheel) => wheel.after_step >= 1 && wheel.after_step < steps);
    const points = steps + wheels.length;
    let slot = 0;
    for (let stepIndex = steps - 1; stepIndex >= 0; stepIndex--) {
      const wheel = wheels.find((candidate) => candidate.after_step === stepIndex + 1);
      if (wheel) {
        push({ type: "wheel", key: wheel.wheel_id, sectionIndex, wheel, slot: slot++, points, height: STEP_HEIGHT, centerY: STEP_HEIGHT / 2 });
      }
      const final = slot === 0;
      push({
        type: "step",
        key: section.chapters[stepIndex]!.chapter_id,
        sectionIndex,
        stepIndex,
        slot: slot++,
        points,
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

/** The section in the middle of the visible part of the list: the one the card at the top is about. */
export function sectionAt(rows: MapRow[], scrollY: number, visibleHeight: number): number {
  return rows.length === 0 ? 0 : rows[rowIndexAt(rows, scrollY + visibleHeight / 2)]!.sectionIndex;
}

/** How far past a section's edge the middle of the screen must be before the card is about the next one. */
export const SECTION_SLACK = 32;

/**
 * The section the card is about, after a scroll: `shown` stays until the middle of the screen is well
 * inside another one, so a list resting on a border does not make it go back and forth.
 */
export function cardSectionAt(rows: MapRow[], shown: number, scrollY: number, visibleHeight: number): number {
  const at = (slack: number) => sectionAt(rows, scrollY + slack, visibleHeight);
  return at(-SECTION_SLACK) === shown || at(SECTION_SLACK) === shown ? shown : at(0);
}

/** Where a step is when it is off screen; null while it can be seen. */
export function stepDirection(row: MapRow, y: number, visibleHeight: number): "up" | "down" | null {
  const middle = row.offset + row.centerY;
  if (middle < y) return "up";
  return middle > y + visibleHeight ? "down" : null;
}

/**
 * The scroll position that puts a step's middle at `focusAt` of the visible height, kept within the
 * list's ends (a step near the top or the bottom of the journey stops where the list does). `footer`:
 * the space under the last row.
 */
export function focusOffset(rows: MapRow[], row: MapRow, visibleHeight: number, focusAt: number, footer: number): number {
  const last = rows[rows.length - 1];
  const end = last ? last.offset + last.height + footer : 0;
  const target = row.offset + row.centerY - visibleHeight * focusAt;
  return Math.max(0, Math.min(target, end - visibleHeight));
}

// The route: a gentle S, like Duolingo's path, the first bend (from the top) to the left. Every section
// starts and ends in the middle, and a bend takes four steps: out to the side, furthest out, back in, the
// middle again (0, 0.71, 1, 0.71 of its depth: half a sine wave). When the steps do not split into fours,
// the bends share them as evenly as they can, the longer ones at the top. A wheel takes a place on it like
// a step: `steps` below counts both (StepRow.points).

/** Steps a bend takes, when the section's steps allow. */
const STEPS_PER_BEND = 4;

/** How many steps each bend of the route takes, from the top. */
function bendLengths(steps: number): number[] {
  const between = steps - 1;
  if (between < 1) return [];
  const count = Math.max(1, Math.round(between / STEPS_PER_BEND));
  const base = Math.floor(between / count);
  const longer = between % count;
  return Array.from({ length: count }, (_, bend) => base + (bend < longer ? 1 : 0));
}

/** How far a bend leans out from the middle. */
function bendDepth(width: number): number {
  return Math.min(64, width * 0.13);
}

/** How far out a bend is at u (0: where it starts, 1: where it ends), from 0 to 1 and back. */
function halfWave(u: number): number {
  const v = Math.min(1, Math.max(0, u));
  return Math.sin(Math.PI * v);
}

/** Horizontal centre of the step in this slot. */
export function stepCenterX(slot: number, steps: number, width: number): number {
  const lengths = bendLengths(steps);
  let start = 0;
  for (let bend = 0; bend < lengths.length; bend++) {
    const length = lengths[bend]!;
    if (slot <= start + length || bend === lengths.length - 1) {
      const lean = bend % 2 === 0 ? -1 : 1;
      return width / 2 + lean * bendDepth(width) * halfWave((slot - start) / length);
    }
    start += length;
  }
  return width / 2;
}

/** Top of a slot's row, from the top of its section. */
function slotTop(slot: number): number {
  return slot === 0 ? 0 : FINAL_HEIGHT + (slot - 1) * STEP_HEIGHT;
}

/** Middle of the step in this slot, from the top of its section; between two slots, halfway. */
function slotCenterY(slot: number): number {
  const below = Math.floor(slot);
  const center = (s: number) => (s === 0 ? FINAL_CENTER : slotTop(s) + STEP_HEIGHT / 2);
  return center(below) + (slot - below) * (center(below + 1) - center(below));
}

/** Below a step its side and shadow show too. */
const UNDER_STEP = 12;
/** The face of a step's button sits higher than the row's middle, by half its side (depth in path-button.tsx). */
const FACE_RISE = Math.round(STEP_SIZE * 0.12) / 2;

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
// and the route (its steps), up to MAX_FIGURE. Its empty corners may reach in beside the
// steps. It stands level with the middle of the bend, or up to FIGURE_DRIFT higher or lower when that
// lets it grow, in the middle of the free room across.

/** A figure's longer side at the most… */
export const MAX_FIGURE = 220;
/** …and a sky motif's: quieter, it fills a hollow without taking it over. */
export const MAX_SKY = 104;
/** …and a Rive figure's (rive-figures.ts): it moves, so it stays smaller than a figure. */
export const MAX_RIVE = 132;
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

/** Every step of a section, from the top of the section. */
function routeBoxes(steps: number, width: number): Rect[] {
  return Array.from({ length: steps }, (_, slot) => figureStepBox(slot, steps, width));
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
