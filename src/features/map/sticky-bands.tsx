import type { ReactNode } from "react";
import { StyleSheet, View } from "react-native";
import Animated, { type SharedValue, useAnimatedStyle } from "react-native-reanimated";

import { HEADER_HEIGHT } from "@/features/map/map-rows";

type StickyBandsProps = {
  scrollY: SharedValue<number>;
  /** Offset of every section's band in the list. */
  offsets: number[];
  /** The section at the top. Its neighbours are mounted too, so crossing into them needs no render. */
  top: number;
  renderBand: (sectionIndex: number) => ReactNode;
};

/**
 * The band of the section being scrolled, held at the top until the next one pushes it away. Drawn over
 * the list instead of with stickyHeaderIndices: React Native places a sticky header only on the next
 * scroll event after it mounts, so after a long jump in a virtualized list the band stayed missing.
 */
export function StickyBands({ scrollY, offsets, top, renderBand }: StickyBandsProps) {
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
      {offsets.map((offset, index) =>
        Math.abs(index - top) <= 1 ? (
          <StickyBand key={index} scrollY={scrollY} offset={offset} nextOffset={offsets[index + 1] ?? null} first={index === 0}>
            {renderBand(index)}
          </StickyBand>
        ) : null,
      )}
    </View>
  );
}

type StickyBandProps = {
  scrollY: SharedValue<number>;
  offset: number;
  nextOffset: number | null;
  first: boolean;
  children: ReactNode;
};

function StickyBand({ scrollY, offset, nextOffset, first, children }: StickyBandProps) {
  const style = useAnimatedStyle(() => {
    const y = scrollY.value;
    // Pulled down past the top, the first band moves with the list.
    if (first && y < offset) return { transform: [{ translateY: offset - y }] };
    const stuck = y >= offset && (nextOffset === null || y < nextOffset);
    if (!stuck) return { transform: [{ translateY: -2 * HEADER_HEIGHT }] };
    return { transform: [{ translateY: nextOffset === null ? 0 : Math.min(0, nextOffset - HEADER_HEIGHT - y) }] };
  });
  return (
    <Animated.View style={[styles.band, style]} pointerEvents="box-none">
      {children}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  band: { position: "absolute", top: 0, left: 0, right: 0 },
});
