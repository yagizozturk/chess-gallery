import { Image } from "expo-image";
import { StyleSheet, View } from "react-native";
import Animated, { FadeIn, FadeOut } from "react-native-reanimated";

import { ClothCover } from "@/features/map/art";

export type MosaicTile = { tile_index: number; url: string | null };

type TileMosaicProps = {
  /** Stable id for the image cache (section id): signed URLs change on every fetch, the images do not. */
  cacheKeyPrefix: string;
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
};

/**
 * The painting as the player has it: opened tiles as images, the rest under cloth. Tiles are row-major
 * (tile 0 top left), cut from the painting exactly like scripts/slice-painting.ts does.
 */
export function TileMosaic({
  cacheKeyPrefix,
  rows,
  cols,
  width,
  height,
  tiles,
  fullImageUrl,
  revealed = false,
  onUrlExpired,
}: TileMosaicProps) {
  const urls = new Map(tiles.map((tile) => [tile.tile_index, tile.url]));
  const showFull = revealed && !!fullImageUrl;

  const cells = [];
  for (let index = 0; index < rows * cols; index++) {
    const r = Math.floor(index / cols);
    const c = index % cols;
    const left = Math.round((c * width) / cols);
    const top = Math.round((r * height) / rows);
    const cellWidth = Math.round(((c + 1) * width) / cols) - left;
    const cellHeight = Math.round(((r + 1) * height) / rows) - top;
    const url = urls.get(index);
    const position = { left, top, width: cellWidth, height: cellHeight };

    if (showFull) continue; // the full image covers every cell

    if (url) {
      cells.push(
        <Animated.View key={`tile-${index}`} entering={FadeIn.duration(350)} style={[styles.cell, position]}>
          <Image
            source={{ uri: url, cacheKey: `${cacheKeyPrefix}/${index}` }}
            style={StyleSheet.absoluteFill}
            contentFit="fill"
            transition={200}
            onError={onUrlExpired}
          />
        </Animated.View>,
      );
    } else {
      cells.push(
        <Animated.View
          key={`cover-${index}`}
          exiting={FadeOut.delay(index * 45).duration(450)}
          style={[styles.cell, position]}
        >
          <ClothCover width={cellWidth} height={cellHeight} seed={index} />
        </Animated.View>,
      );
    }
  }

  return (
    <View style={{ width, height }}>
      {showFull ? (
        <Image
          source={{ uri: fullImageUrl, cacheKey: `${cacheKeyPrefix}/full` }}
          style={StyleSheet.absoluteFill}
          contentFit="fill"
          transition={400}
          onError={onUrlExpired}
        />
      ) : null}
      {cells}
    </View>
  );
}

const styles = StyleSheet.create({
  cell: { position: "absolute", overflow: "hidden" },
});
