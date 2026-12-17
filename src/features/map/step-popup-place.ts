/** What the popup points at, in the list's content coordinates: the middle of the step and its top and bottom. */
export type PopupAnchor = { x: number; top: number; bottom: number };

/** Between the step and the popup's arrow tip. */
export const POPUP_GAP = 10;
/** Kept free between the popup and the list's top or bottom edge. */
export const POPUP_MARGIN = 12;
/**
 * The popup's height, for the placement only (its text grows with the font size, so this is generous):
 * title, two lines, the button and the padding.
 */
export const POPUP_HEIGHT = 196;

export type PopupPlace = {
  /** Under the step (the arrow on top) or over it. */
  side: "below" | "above";
  /** Where the list must glide first so the popup fits under the step; null when it fits as it is. */
  scrollTo: number | null;
};

/**
 * Under the step if it fits on screen, as on Duolingo; else over it; else the list glides up just enough
 * to make room under it.
 */
export function placePopup(anchor: PopupAnchor, scrollY: number, visibleHeight: number, height = POPUP_HEIGHT): PopupPlace {
  const room = POPUP_GAP + height + POPUP_MARGIN;
  if (anchor.bottom - scrollY + room <= visibleHeight) return { side: "below", scrollTo: null };
  if (anchor.top - scrollY - room >= 0) return { side: "above", scrollTo: null };
  return { side: "below", scrollTo: Math.max(0, anchor.bottom + room - visibleHeight) };
}

/** The popup's left edge and the arrow's place along it: the card spans the screen less the margins, the arrow under the step. */
export function popupBox(anchorX: number, screenWidth: number, margin: number, maxWidth: number, arrowInset: number) {
  const width = Math.min(maxWidth, screenWidth - margin * 2);
  const left = Math.min(Math.max(margin, anchorX - width / 2), screenWidth - margin - width);
  const arrowX = Math.min(Math.max(arrowInset, anchorX - left), width - arrowInset);
  return { left, width, arrowX };
}
