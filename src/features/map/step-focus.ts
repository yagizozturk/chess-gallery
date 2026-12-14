// Another screen (the gallery's "Continue Journey") asks the map to bring the step to play into view.
// Set before navigating to the map, taken by the map once it is focused.
let requested = false;

export function requestStepFocus() {
  requested = true;
}

/** Takes the request (once). */
export function takeStepFocus(): boolean {
  const taken = requested;
  requested = false;
  return taken;
}
