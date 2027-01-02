import { useCallback, useEffect, useRef } from "react";

/**
 * Opens one screen from the map at a time (specs/040-puzzle-screen-polish): the next one slides in over a map
 * that still takes touches, and a second quick tap would open a second. Free again once the map is back in front.
 */
export function useOpenOnce(focused: boolean): (open: () => void) => void {
  const opening = useRef(false);
  useEffect(() => {
    if (focused) opening.current = false;
  }, [focused]);
  return useCallback((open) => {
    if (opening.current) return;
    opening.current = true;
    open();
  }, []);
}
