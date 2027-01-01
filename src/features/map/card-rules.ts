import type { JourneySection } from "@/api/types";
import { isBasics } from "@/features/basics/basics-section";

// The section card over the map (specs/039-collapsing-section-card): its sizes, and what it does without
// drawing anything. Plain numbers and functions, read by the tests; the worklets run on the UI thread.

/** The wide card's height, its darker bottom edge included… */
export const WIDE_HEIGHT = 142;
/** …and the small one's. */
export const COMPACT_HEIGHT = 72;
/** Above the card, and under the wide one. */
export const CARD_TOP = 4;
const CARD_BOTTOM = 12;
/** What the list keeps free above its first row, whatever the card's size: changing the card never moves the map. */
export const CARD_SPACE = CARD_TOP + WIDE_HEIGHT + CARD_BOTTOM;
/** The card's darker bottom edge, its "3D" side. */
export const CARD_EDGE = 6;
/** The painting on the small card, its frame included, fits in a square of this size… */
export const COMPACT_PAINTING = 50;
/** …this far from the card's left side. */
export const COMPACT_INSET = 12;

/** The card's height on its way from wide (0) to small (1). */
export function cardHeight(progress: number): number {
  "worklet";
  return WIDE_HEIGHT + (COMPACT_HEIGHT - WIDE_HEIGHT) * progress;
}

export const COLLAPSE_MS = 280;
export const EXPAND_MS = 300;

/** How far a finger takes the list, either way, before the card gets out of its way. */
export const COLLAPSE_AFTER = 48;

/**
 * compact: the small card. from: where the list stood when the player's finger took it; null while nobody
 * scrolls, or the app does.
 */
export type CardScroll = { compact: boolean; from: number | null };

export const WIDE: CardScroll = { compact: false, from: null };

/** A finger starts to drag the list. */
export function dragBegan(card: CardScroll, y: number): CardScroll {
  "worklet";
  return { compact: card.compact, from: y };
}

/** The list moved: by the finger or the throw it gave (from is set), or by the app (it is not). */
export function scrolled(card: CardScroll, y: number): CardScroll {
  "worklet";
  if (card.compact || card.from === null || Math.abs(y - card.from) < COLLAPSE_AFTER) return card;
  return { compact: true, from: card.from };
}

/** The player's scroll is over, or the app takes the list from here. */
export function letGo(card: CardScroll): CardScroll {
  "worklet";
  return card.from === null ? card : { compact: card.compact, from: null };
}

/**
 * The magnifier on the small card. ready: opens the guess; waiting: no tile is open yet, it says what the
 * guess needs; null: nothing to guess (named, complete, locked, the lessons).
 */
export function guessChance(section: JourneySection): "ready" | "waiting" | null {
  if (section.status === "locked" || section.revealed || isBasics(section)) return null;
  return section.can_guess ? "ready" : "waiting";
}

/** The size and place of the painting: as the wide card has it, and how it goes to the small one. */
export function paintingPlaces(cardWidth: number, frame: { width: number; height: number }, right: number) {
  const face = (height: number) => (height - CARD_EDGE) / 2;
  const wide = { x: cardWidth - right - frame.width / 2, y: face(WIDE_HEIGHT) };
  const compact = { x: COMPACT_INSET + COMPACT_PAINTING / 2, y: face(COMPACT_HEIGHT) };
  return {
    left: wide.x - frame.width / 2,
    top: wide.y - frame.height / 2,
    moveX: compact.x - wide.x,
    moveY: compact.y - wide.y,
    scale: Math.min(COMPACT_PAINTING / frame.width, COMPACT_PAINTING / frame.height),
  };
}
