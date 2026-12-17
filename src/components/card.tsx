import type { ReactNode } from "react";
import { StyleSheet, View, type ViewStyle } from "react-native";

import { colors, radius, spacing } from "@/theme";

/** The card's darker bottom edge. */
export const CARD_EDGE = 5;
/** A modal card's deeper edge. */
export const MODAL_EDGE = 6;

type CardProps = {
  children: ReactNode;
  /** The face: padding, colours, border, radius. */
  style?: ViewStyle | ViewStyle[];
  /** How far the face stands above its edge. */
  edge?: number;
  edgeColor?: string;
};

/** How the card sits among its siblings: these go on the outer box, not on the face inside it. */
const OUTER_KEYS = [
  "flex",
  "flexGrow",
  "flexShrink",
  "flexBasis",
  "alignSelf",
  "width",
  "minWidth",
  "maxWidth",
  "margin",
  "marginTop",
  "marginBottom",
  "marginLeft",
  "marginRight",
  "marginHorizontal",
  "marginVertical",
] as const satisfies readonly (keyof ViewStyle)[];

/** Splits a style into the outer box's layout and the face's look. */
export function splitCardStyle(style: ViewStyle): { outer: ViewStyle; face: ViewStyle } {
  const outer: Record<string, unknown> = {};
  const face: Record<string, unknown> = { ...style };
  for (const key of OUTER_KEYS) {
    if (key in face) {
      outer[key] = face[key];
      delete face[key];
    }
  }
  return { outer: outer as ViewStyle, face: face as ViewStyle };
}

/**
 * Whether the face grows to fill the card: only for a card that flexes in its row or column (it may then
 * be stretched taller than its face). Always growing made a card centred on a screen (a modal's) as tall
 * as the screen: Yoga lets a growing child take all the room an auto-sized box is offered.
 */
export function cardFills(outer: ViewStyle): boolean {
  return (typeof outer.flex === "number" && outer.flex > 0) || (outer.flexGrow ?? 0) > 0;
}

/**
 * A dark raised card on the wall: a face with one even border on a darker edge drawn as its own layer
 * under it, like Chunky. A thicker bottom border in another colour would meet the side borders in a seam
 * on the rounded corners. The style's flex, size and margins place the card; the rest dresses the face,
 * which fills the card.
 */
export function Card({ children, style, edge = CARD_EDGE, edgeColor = colors.cardEdge }: CardProps) {
  const { outer, face } = splitCardStyle(StyleSheet.flatten([styles.face, style]) ?? styles.face);
  return (
    <View style={[outer, { paddingBottom: edge }]}>
      <View style={[styles.edge, { top: edge, borderRadius: face.borderRadius, backgroundColor: edgeColor }]} />
      <View style={[face, cardFills(outer) && styles.fill]}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  face: {
    gap: spacing.md,
    padding: spacing.lg,
    borderRadius: radius.xl,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  edge: { ...StyleSheet.absoluteFill },
  // The face grows with a card stretched by its row or column (cardFills).
  fill: { flexGrow: 1 },
});
