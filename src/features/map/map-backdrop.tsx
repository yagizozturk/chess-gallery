import { StyleSheet, useWindowDimensions, View } from "react-native";
import Animated, { type SharedValue, useAnimatedStyle } from "react-native-reanimated";
import Svg, { Path } from "react-native-svg";

import { BRICK, WALL_TILE as TILE, wallPieces } from "@/features/map/wall";
import { darkMapColors } from "@/theme";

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

/** The wall as it is (for screens over the map that do not scroll; the share card at its own width). */
export function StillBackdrop({ width: fixedWidth }: { width?: number } = {}) {
  const { width: windowWidth } = useWindowDimensions();
  const width = fixedWidth ?? windowWidth;
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.clip]}>
      <Tile width={width} />
    </View>
  );
}

function Tile({ width }: { width: number }) {
  return (
    <View style={{ width, height: TILE }}>
      {wallPieces(width).map((piece, i) =>
        piece.kind === "brick" ? (
          <View key={i} style={[styles.brick, { left: piece.left, top: piece.top, width: piece.width }]} />
        ) : (
          <Svg
            key={i}
            width={piece.width}
            height={piece.height}
            viewBox="0 0 20 20"
            style={{ position: "absolute", left: piece.left, top: piece.top }}
          >
            <Path d="M10 0 C11 7 13 9 20 10 C13 11 11 13 10 20 C9 13 7 11 0 10 C7 9 9 7 10 0 Z" fill={darkMapColors.star} />
          </Svg>
        ),
      )}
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
