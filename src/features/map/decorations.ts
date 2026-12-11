import type { ImageSource } from "expo-image";
import type { AnimationObject } from "lottie-react-native";
import type { ComponentType } from "react";

/**
 * What can stand beside the route, in a square box:
 *   lottie     a Lottie JSON file: require("@/../assets/map/cat.json"). Loops while the map is open.
 *   image      a still SVG or PNG, or an animated GIF or WebP: require("@/../assets/map/vase.svg").
 *              The CSS and SMIL animations inside an SVG file do not play: use Lottie or a component.
 *   component  anything drawn in code, such as react-native-svg shapes moved by Reanimated.
 */
export type MapDecoration =
  | { type: "lottie"; source: AnimationObject }
  | { type: "image"; source: ImageSource | number }
  | { type: "component"; component: ComponentType<{ size: number }> };

/**
 * Decorations of each section, by section id, from the top down: one for every bend of the route, in
 * the empty side of it (the first on the right, the next on the left…). A 3×3 section has 2 bends, a
 * 4×4 has 4. null leaves a bend empty.
 *
 * Players see them before they guess the painting: nothing here may give it away.
 */
export const sectionDecorations: Record<string, (MapDecoration | null)[]> = {};
