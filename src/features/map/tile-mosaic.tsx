import { Image } from "expo-image";
import { useEffect, useState } from "react";
import { StyleSheet, View } from "react-native";
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSequence,
  withTiming,
} from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";

import { ClothCover } from "@/features/map/art";
import { imageSource } from "@/features/map/image-source";
import { tubeColors } from "@/theme";

export type MosaicTile = { tile_index: number; url: string | null };

/** How long a freshly opened tile's cloth holds before it lifts. */
const LIFT_HOLD_MS = 700;
const LIFT_MS = 750;

type TileMosaicProps = {
  rows: number;
  cols: number;
  width: number;
  height: number;
  tiles: MosaicTile[];
  /** Shown under the tiles once revealed; the cloth covers then lift away. */
  fullImageUrl?: string | null;
  revealed?: boolean;
  /** An image failed to load (most likely an expired signed URL): ask for fresh URLs. */
  onUrlExpired?: () => void;
  /** A tile that just opened: its cloth lifts off once (the solved popup). */
  liftTileIndex?: number | null;
  /** The same for several at once (the map's section card). */
  liftTiles?: readonly number[];
  /** How long that cloth holds before it lifts, and how long the lift takes. */
  liftHoldMs?: number;
  liftMs?: number;
  /** A tile to point out (the result screen): a golden frame around it lights up once, after this long; `still`: it simply stays. */
  glow?: { tileIndex: number; delayMs: number; still: boolean } | null;
};

/**
 * The painting as the player has it: opened tiles as images, the rest under cloth. Tiles are row-major
 * (tile 0 top left), cut from the painting exactly like scripts/slice-painting.ts does.
 *
 * Covers animate themselves rather than through entering/exiting: those also run when a list drops the
 * whole mosaic, which left it hanging over the map.
 */
export function TileMosaic({
  rows,
  cols,
  width,
  height,
  tiles,
  fullImageUrl,
  revealed = false,
  onUrlExpired,
  liftTileIndex = null,
  liftTiles,
  liftHoldMs = LIFT_HOLD_MS,
  liftMs = LIFT_MS,
  glow = null,
}: TileMosaicProps) {
  const urls = new Map(tiles.map((tile) => [tile.tile_index, tile.url]));
  const showFull = revealed && !!fullImageUrl;
  // Revealed while on screen: tiles and covers stay until the full image is there.
  const [fullReady, setFullReady] = useState(showFull);
  const uncovered = showFull && fullReady;

  const cellAt = (index: number) => {
    const r = Math.floor(index / cols);
    const c = index % cols;
    const left = Math.round((c * width) / cols);
    const top = Math.round((r * height) / rows);
    return { left, top, width: Math.round(((c + 1) * width) / cols) - left, height: Math.round(((r + 1) * height) / rows) - top };
  };

  const cells = [];
  for (let index = 0; index < rows * cols; index++) {
    const place = cellAt(index);
    const { width: cellWidth, height: cellHeight } = place;
    const url = urls.get(index);

    cells.push(
      <View key={index} style={[styles.cell, place]}>
        {url && !uncovered ? (
          <Image
            source={imageSource(url)}
            style={StyleSheet.absoluteFill}
            contentFit="fill"
            transition={200}
            onError={onUrlExpired}
          />
        ) : null}
        {url && (index === liftTileIndex || liftTiles?.includes(index)) ? (
          <LiftingCover width={cellWidth} height={cellHeight} seed={index} holdMs={liftHoldMs} liftMs={liftMs} />
        ) : (
          <Cover width={cellWidth} height={cellHeight} seed={index} on={!url && !uncovered} />
        )}
      </View>,
    );
  }

  return (
    <View style={{ width, height }}>
      {showFull ? (
        <Image
          source={imageSource(fullImageUrl)}
          style={StyleSheet.absoluteFill}
          contentFit="fill"
          transition={400}
          onLoad={() => setFullReady(true)}
          onError={onUrlExpired}
        />
      ) : null}
      {cells}
      {/* Over its neighbours, once its picture is there. */}
      {glow && (uncovered || urls.get(glow.tileIndex)) ? <TileGlow place={cellAt(glow.tileIndex)} delayMs={glow.delayMs} still={glow.still} /> : null}
    </View>
  );
}

/** The cloth over a closed tile. Taken off, it fades, each tile a little after the one before. */
function Cover({ width, height, seed, on }: { width: number; height: number; seed: number; on: boolean }) {
  const [gone, setGone] = useState(!on);
  const opacity = useSharedValue(on ? 1 : 0);

  useEffect(() => {
    if (on) {
      setGone(false);
      opacity.value = 1;
    } else {
      opacity.value = withDelay(
        seed * 45,
        withTiming(0, { duration: 450 }, (finished) => {
          if (finished) scheduleOnRN(setGone, true);
        }),
      );
    }
  }, [on, opacity, seed]);

  const animated = useAnimatedStyle(() => ({ opacity: opacity.value }));
  if (gone) return null;
  return (
    <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, animated]}>
      <ClothCover width={width} height={height} seed={seed} />
    </Animated.View>
  );
}

/** The cloth over a freshly opened tile: it holds while the popup settles, then lifts up and away. */
function LiftingCover({ width, height, seed, holdMs, liftMs }: { width: number; height: number; seed: number; holdMs: number; liftMs: number }) {
  const progress = useSharedValue(0);

  useEffect(() => {
    progress.value = withDelay(holdMs, withTiming(1, { duration: liftMs, easing: Easing.in(Easing.cubic) }));
  }, [progress, holdMs, liftMs]);

  const animated = useAnimatedStyle(() => ({
    opacity: 1 - progress.value,
    transform: [
      { translateY: -height * 0.9 * progress.value },
      { rotate: `${-8 * progress.value}deg` },
      { scale: 1 + 0.08 * progress.value },
    ],
  }));

  return (
    <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, animated]}>
      <ClothCover width={width} height={height} seed={seed} />
    </Animated.View>
  );
}

const GLOW_IN_MS = 220;
const GLOW_HOLD_MS = 380;
const GLOW_OUT_MS = 480;

type TileGlowProps = { place: { left: number; top: number; width: number; height: number }; delayMs: number; still: boolean };

/** The light on a freshly opened tile: in, a moment, and out again; with Reduce Motion its frame stays. */
function TileGlow({ place, delayMs, still }: TileGlowProps) {
  const light = useSharedValue(still ? 1 : 0);

  useEffect(() => {
    if (still) return;
    light.value = withDelay(
      delayMs,
      withSequence(withTiming(1, { duration: GLOW_IN_MS }), withDelay(GLOW_HOLD_MS, withTiming(0, { duration: GLOW_OUT_MS }))),
    );
  }, [light, delayMs, still]);

  const animated = useAnimatedStyle(() => ({ opacity: light.value }));
  return (
    <Animated.View pointerEvents="none" style={[styles.glow, place, animated]}>
      {still ? null : <View style={styles.sheen} />}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  cell: { position: "absolute", overflow: "hidden" },
  glow: {
    position: "absolute",
    borderWidth: 3,
    borderColor: tubeColors.goldLight,
    shadowColor: tubeColors.gold,
    shadowOpacity: 1,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 0 },
  },
  sheen: { flex: 1, backgroundColor: "rgba(255, 244, 200, 0.34)" },
});
