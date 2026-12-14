import { type ReactNode, useMemo } from "react";
import { Pressable, type StyleProp, StyleSheet, View, type ViewStyle } from "react-native";
import Animated from "react-native-reanimated";

import type { BoardEvents } from "@/features/puzzle/board/effects/events";
import { COMBO_HEIGHT, ComboCounter } from "@/features/puzzle/board/effects/parts/combo-counter";
import { HudTitles } from "@/features/puzzle/board/effects/parts/hud-titles";
import { SpeedLines } from "@/features/puzzle/board/effects/parts/speed-lines";
import { useBoardCamera } from "@/features/puzzle/board/effects/use-board-camera";
import type { Orientation } from "@/features/puzzle/board/geometry";

// =================================================================================================
// What the board stands on (specs/019-board-effects): the camera moves the board and its frame; speed
// lines shoot out from behind it; the counter on the frame's top edge and the big titles over the
// board's top quarter stand still. Always there, effects on or off, so turning them on or off never
// mounts the board again; with no events it is a plain View. While the solving move is celebrated, a tap
// anywhere on it skips the celebration.
// =================================================================================================

type BoardStageProps = {
  /** The effects' stream; null when the effects are off. */
  events: BoardEvents | null;
  boardSize: number;
  orientation: Orientation;
  /** The frame's thickness around the board: the counter sits on its top edge. */
  frame?: number;
  /** While set, a tap on the board calls it, and nothing under it is touched. */
  onSkip?: () => void;
  skipLabel?: string;
  style?: StyleProp<ViewStyle>;
  /** The board in its frame. */
  children: ReactNode;
};

/** Decoration only: screen readers skip it (FR-020). */
const HIDDEN = { accessibilityElementsHidden: true, importantForAccessibility: "no-hide-descendants" } as const;

export function BoardStage({ events, boardSize, orientation, frame = 0, onSkip, skipLabel, style, children }: BoardStageProps) {
  const camera = useBoardCamera(events, boardSize, orientation);
  const squareSize = boardSize / 8;
  const center = useMemo(() => ({ x: frame + boardSize / 2, y: frame + boardSize / 2 }), [boardSize, frame]);

  return (
    <View style={style}>
      <View style={StyleSheet.absoluteFill} pointerEvents="none" {...HIDDEN}>
        <SpeedLines events={events} boardSize={boardSize} center={center} />
      </View>
      {/* iOS sorts siblings tilted in 3D by depth: the side of the board the camera leans toward would
          cover the titles and the counter drawn after it. A flat view of its own keeps the board under them. */}
      <View collapsable={false}>
        <Animated.View style={camera}>{children}</Animated.View>
      </View>
      <View style={[styles.band, { top: frame + squareSize * 0.35, height: squareSize * 2.4 }]} pointerEvents="none" {...HIDDEN}>
        <HudTitles events={events} squareSize={squareSize} />
      </View>
      <View style={[styles.band, styles.counter, { top: frame - COMBO_HEIGHT, height: COMBO_HEIGHT }]} pointerEvents="none" {...HIDDEN}>
        <ComboCounter events={events} />
      </View>
      {onSkip ? <Pressable style={StyleSheet.absoluteFill} onPress={onSkip} accessibilityRole="button" accessibilityLabel={skipLabel} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  band: { position: "absolute", left: 0, right: 0 },
  counter: { alignItems: "center" },
});
