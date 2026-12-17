import { describe, expect, it } from "@jest/globals";

import { placePopup, POPUP_GAP, POPUP_HEIGHT, POPUP_MARGIN, popupBox } from "@/features/map/step-popup-place";

const ROOM = POPUP_GAP + POPUP_HEIGHT + POPUP_MARGIN;

describe("placePopup", () => {
  it("goes under the step when it fits", () => {
    expect(placePopup({ x: 100, top: 1000, bottom: 1070 }, 800, 600)).toEqual({ side: "below", scrollTo: null });
  });

  it("goes over the step near the bottom of the screen", () => {
    expect(placePopup({ x: 100, top: 1300, bottom: 1370 }, 800, 600)).toEqual({ side: "above", scrollTo: null });
  });

  it("glides just enough to fit under the step when it fits neither way", () => {
    const anchor = { x: 100, top: 900, bottom: 970 };
    expect(placePopup(anchor, 700, 400)).toEqual({ side: "below", scrollTo: anchor.bottom + ROOM - 400 });
  });
});

describe("popupBox", () => {
  it("spans the screen less the margins and points at the step", () => {
    expect(popupBox(120, 390, 16, 420, 28)).toEqual({ left: 16, width: 358, arrowX: 104 });
  });

  it("stays on a wide screen under the step, inside the screen", () => {
    expect(popupBox(900, 1000, 16, 420, 28)).toEqual({ left: 564, width: 420, arrowX: 336 });
  });

  it("keeps the arrow off the rounded corners", () => {
    expect(popupBox(5, 390, 16, 420, 28).arrowX).toBe(28);
    expect(popupBox(389, 390, 16, 420, 28).arrowX).toBe(358 - 28);
  });
});
