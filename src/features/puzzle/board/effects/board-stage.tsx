import type { ReactNode } from "react";
import { type StyleProp, StyleSheet, View, type ViewStyle } from "react-native";
import Animated from "react-native-reanimated";

import type { BoardEvents } from "@/features/puzzle/board/effects/events";
import { COMBO_HEIGHT, ComboCounter } from "@/features/puzzle/board/effects/parts/combo-counter";
import { useBoardCamera } from "@/features/puzzle/board/effects/use-board-camera";
import type { Orientation } from "@/features/puzzle/board/geometry";

// =================================================================================================
// What the board stands on (specs/019-board-effects): the camera moves the board and its frame, the
// counter sits over the frame's top edge and stays still. Always there, effects on or off, so turning
// them on or off never mounts the board again; with no events it is a plain View.
// =================================================================================================

type BoardStageProps = {
  /** The effects' stream; null when the effects are off. */
  events: BoardEvents | null;
  boardSize: number;
  orientation: Orientation;
  /** The frame's thickness above the board: the counter sits on it. */
  frame?: number;
  style?: StyleProp<ViewStyle>;
  /** The board in its frame. */
  children: ReactNode;
};

export function BoardStage({ events, boardSize, orientation, frame = 0, style, children }: BoardStageProps) {
  const camera = useBoardCamera(events, boardSize, orientation);
  return (
    <View style={style}>
      <Animated.View style={camera}>{children}</Animated.View>
      <View style={[styles.hud, { top: frame - COMBO_HEIGHT }]} pointerEvents="none">
        <ComboCounter events={events} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  hud: { position: "absolute", left: 0, right: 0, height: COMBO_HEIGHT, alignItems: "center" },
});
