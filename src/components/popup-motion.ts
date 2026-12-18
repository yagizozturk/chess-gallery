import { Easing, type EntryAnimationsValues, type LayoutAnimation, withTiming } from "react-native-reanimated";

/** How long a popup takes to come in. */
export const POPUP_IN_MS = 200;
/** How far a panel from the bottom rises as it comes in. */
const PANEL_RISE = 24;

/**
 * How every popup card comes in (the account sheet, the gallery's painting, the map's step popup): a
 * quick fade while it grows from 96% to its size, easing out. No spring, so nothing overshoots and
 * settles back; a modal's own fade carries the backdrop.
 */
export function popupEntering(_values: EntryAnimationsValues): LayoutAnimation {
  "worklet";
  const timing = { duration: POPUP_IN_MS, easing: Easing.out(Easing.cubic) };
  return {
    initialValues: { opacity: 0, transform: [{ scale: 0.96 }] },
    animations: { opacity: withTiming(1, timing), transform: [{ scale: withTiming(1, timing) }] },
  };
}

/** A panel at the bottom of the screen (the painting's "About"): the same fade, rising a little. */
export function panelEntering(_values: EntryAnimationsValues): LayoutAnimation {
  "worklet";
  const timing = { duration: POPUP_IN_MS, easing: Easing.out(Easing.cubic) };
  return {
    initialValues: { opacity: 0, transform: [{ translateY: PANEL_RISE }] },
    animations: { opacity: withTiming(1, timing), transform: [{ translateY: withTiming(0, timing) }] },
  };
}
