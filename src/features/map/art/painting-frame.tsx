import type { ReactNode } from "react";
import { StyleSheet, View } from "react-native";

import { mapColors } from "@/theme";

export type FrameVariant = "locked" | "active" | "completed";

const FRAME = {
  locked: { outer: mapColors.stone, inner: mapColors.stoneLight, edge: "#8A8378" },
  active: { outer: mapColors.walnut, inner: mapColors.walnutLight, edge: "#4E331E" },
  completed: { outer: mapColors.gilt, inner: mapColors.giltLight, edge: mapColors.giltDark },
} as const;

type PaintingFrameProps = { variant: FrameVariant; thickness?: number; children: ReactNode };

/**
 * A picture frame: outer moulding, inner bevel, then the canvas.
 * Placeholder art: replace with a nine-slice frame image per variant; keep the same props.
 */
export function PaintingFrame({ variant, thickness = 10, children }: PaintingFrameProps) {
  const c = FRAME[variant];
  return (
    <View style={[styles.outer, { padding: thickness * 0.65, backgroundColor: c.outer, borderColor: c.edge }]}>
      <View style={[styles.inner, { padding: thickness * 0.35, backgroundColor: c.inner, borderColor: c.edge }]}>
        <View style={[styles.canvas, { borderColor: c.edge }]}>{children}</View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  outer: {
    borderRadius: 3,
    borderWidth: 1.5,
    shadowColor: "#3B2A18",
    shadowOpacity: 0.28,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 5 },
  },
  inner: { borderWidth: 1 },
  canvas: { borderWidth: 1, overflow: "hidden", backgroundColor: "#2A2320" },
});
