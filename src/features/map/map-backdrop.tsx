import { StyleSheet, useWindowDimensions, View } from "react-native";
import Animated, { type SharedValue, useAnimatedStyle } from "react-native-reanimated";
import Svg, { Path } from "react-native-svg";

import { darkMapColors } from "@/theme";

/** The pattern repeats every TILE points, at least one screen tall. */
const TILE = 960;
const BRICK = { height: 20, gap: 5, radius: 6 };

/** A few bricks of the wall showing through, held to the left or right edge (inset: from that edge). */
type Bricks = { side: "left" | "right"; inset: number; top: number; rows: { dx: number; width: number }[][] };
type Star = { side: "left" | "right"; inset: number; top: number; size: number };

const BRICKS: Bricks[] = [
  { side: "right", inset: 18, top: 70, rows: [[{ dx: 28, width: 46 }], [{ dx: 0, width: 50 }]] },
  { side: "left", inset: 14, top: 190, rows: [[{ dx: 28, width: 54 }], [{ dx: 0, width: 50 }, { dx: 55, width: 54 }]] },
  { side: "right", inset: 10, top: 470, rows: [[{ dx: 0, width: 48 }], [{ dx: 30, width: 52 }]] },
  { side: "left", inset: 20, top: 650, rows: [[{ dx: 0, width: 52 }]] },
  { side: "right", inset: 24, top: 800, rows: [[{ dx: 0, width: 50 }], [{ dx: 34, width: 50 }]] },
];

const STARS: Star[] = [
  { side: "right", inset: 30, top: 300, size: 16 },
  { side: "left", inset: 40, top: 560, size: 14 },
  { side: "right", inset: 64, top: 690, size: 14 },
  { side: "left", inset: 26, top: 900, size: 12 },
  { side: "left", inset: 70, top: 40, size: 12 },
];

/**
 * The wall behind the map: faint bricks and four-pointed stars near the edges, moving with the list.
 * Drawn once as a tile that repeats, so a long map costs no more than a short one.
 */
export function MapBackdrop({ scrollY }: { scrollY: SharedValue<number> }) {
  const { width } = useWindowDimensions();
  const move = useAnimatedStyle(() => {
    const shift = ((scrollY.value % TILE) + TILE) % TILE;
    return { transform: [{ translateY: -shift }] };
  });
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.clip]}>
      <Animated.View style={move}>
        <Tile width={width} />
        <Tile width={width} />
      </Animated.View>
    </View>
  );
}

/** The wall as it is (for screens over the map that do not scroll). */
export function StillBackdrop() {
  const { width } = useWindowDimensions();
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.clip]}>
      <Tile width={width} />
    </View>
  );
}

function Tile({ width }: { width: number }) {
  const x = (side: "left" | "right", inset: number, size: number) => (side === "left" ? inset : width - inset - size);
  return (
    <View style={{ width, height: TILE }}>
      {BRICKS.map((group, g) => {
        const groupWidth = Math.max(...group.rows.map((row) => Math.max(...row.map((brick) => brick.dx + brick.width))));
        const left = x(group.side, group.inset, groupWidth);
        return group.rows.map((row, r) =>
          row.map((brick, b) => (
            <View
              key={`${g}-${r}-${b}`}
              style={[
                styles.brick,
                { left: left + brick.dx, top: group.top + r * (BRICK.height + BRICK.gap), width: brick.width },
              ]}
            />
          )),
        );
      })}
      {STARS.map((star, i) => (
        <Svg
          key={i}
          width={star.size}
          height={star.size}
          viewBox="0 0 20 20"
          style={{ position: "absolute", left: x(star.side, star.inset, star.size), top: star.top }}
        >
          <Path d="M10 0 C11 7 13 9 20 10 C13 11 11 13 10 20 C9 13 7 11 0 10 C7 9 9 7 10 0 Z" fill={darkMapColors.star} />
        </Svg>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  clip: { overflow: "hidden" },
  brick: {
    position: "absolute",
    height: BRICK.height,
    borderRadius: BRICK.radius,
    backgroundColor: darkMapColors.brick,
  },
});
