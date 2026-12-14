import { memo, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { StyleSheet, Text, View } from "react-native";
import Animated, { useAnimatedStyle, useSharedValue } from "react-native-reanimated";
import Svg, { Path, Rect } from "react-native-svg";

import { eventOf, RESIGN_LINES } from "@/features/puzzle/board/effects/events";
import { clamp01, easeOutCubic, type EffectLayerProps, envelope, type Point, squareCenter, useMoments, useTimers } from "@/features/puzzle/board/effects/layout";
import { after, linear, to } from "@/features/puzzle/board/effects/motion";
import { GG_MS, REACTION_MS } from "@/features/puzzle/board/effects/timing";
import { boardColors, playFonts, puzzleColors } from "@/theme";

// =================================================================================================
// The other side gives up (specs/019-board-effects, FR-015): a white flag goes up next to its king and
// a speech bubble says one of its lines, then "gg". Drawn once per puzzle, so it is plain React.
// =================================================================================================

/** puzzle.effects.reactions, in the order of the event's `reaction`. */
const LINE_KEYS = ["a", "b", "c", "d", "e"] as const satisfies readonly string[] & { length: typeof RESIGN_LINES };

type Scene = {
  id: number;
  king: Point;
  line: string;
  at: number;
  /** The king is near the top: the bubble goes under it. */
  below: boolean;
  /** The king is on the right half: the flag goes on its left. */
  flagLeft: boolean;
};

export const ResignScene = memo(function ResignScene({ events, squareSize, orientation }: EffectLayerProps) {
  const { t } = useTranslation();
  const [scene, setScene] = useState<Scene | null>(null);
  const timers = useTimers();
  const nextId = useRef(0);

  useMoments(events, (moment) => {
    if (eventOf(moment, "reset")) {
      timers.clear();
      setScene(null);
      return;
    }
    const resign = eventOf(moment, "resign");
    if (!resign) return;
    const king = squareCenter(resign.king, squareSize, orientation);
    const next: Scene = {
      id: nextId.current++,
      king,
      line: t(`puzzle.effects.reactions.${LINE_KEYS[resign.reaction] ?? LINE_KEYS[0]}`),
      at: resign.at,
      below: king.y < squareSize * 2,
      flagLeft: king.x > squareSize * 4,
    };
    setScene(next);
    timers.later(resign.at + REACTION_MS + GG_MS + 100, () => setScene((current) => (current?.id === next.id ? null : current)));
  });

  if (!scene) return null;
  return (
    <>
      <WhiteFlag key={`flag${scene.id}`} scene={scene} squareSize={squareSize} />
      <Bubble key={`line${scene.id}`} text={scene.line} scene={scene} from={scene.at} ms={REACTION_MS} squareSize={squareSize} />
      <Bubble key={`gg${scene.id}`} text={t("puzzle.effects.gg")} scene={scene} from={scene.at + REACTION_MS} ms={GG_MS} squareSize={squareSize} />
    </>
  );
});

/** A 0 → 1 progress over `ms` that starts `from` ms after it mounts. */
function useProgress(from: number, ms: number) {
  const progress = useSharedValue(0);
  useEffect(() => {
    progress.set(after(from, to(1, ms, linear)));
  }, [from, ms, progress]);
  return progress;
}

function WhiteFlag({ scene, squareSize }: { scene: Scene; squareSize: number }) {
  const progress = useProgress(scene.at, REACTION_MS + GG_MS);
  const width = squareSize * 0.8;
  const height = squareSize;
  const side = scene.flagLeft ? -1 : 1;
  const rise = squareSize * 0.5;
  const style = useAnimatedStyle(() => {
    const p = progress.get();
    if (p <= 0 || p >= 1) return { opacity: 0 };
    // Goes up beside the king, then waves until the end.
    const up = easeOutCubic(clamp01(p / 0.15));
    return {
      opacity: envelope(p, 0.06, 0.9),
      transform: [{ translateY: (1 - up) * rise }, { rotate: `${Math.sin(p * Math.PI * 10) * 6}deg` }],
    };
  });
  return (
    <Animated.View
      style={[
        styles.part,
        styles.flag,
        { left: scene.king.x + side * squareSize * 0.55 - width / 2, top: scene.king.y + squareSize * 0.42 - height, width, height },
        style,
      ]}
    >
      <Svg width={width} height={height} viewBox="0 0 24 30" style={scene.flagLeft ? styles.mirrored : undefined}>
        <Rect x={3} y={1} width={2.2} height={28} rx={1.1} fill={boardColors.flagPole} />
        <Path
          d="M5.2 3 C 10 0.5, 14 6, 22 2.6 L 22 15 C 14 18.6, 10 13, 5.2 15.4 Z"
          fill={boardColors.flagCloth}
          stroke={puzzleColors.effectOutline}
          strokeOpacity={0.35}
          strokeWidth={0.8}
        />
      </Svg>
    </Animated.View>
  );
}

function Bubble({ text, scene, from, ms, squareSize }: { text: string; scene: Scene; from: number; ms: number; squareSize: number }) {
  const progress = useProgress(from, ms);
  const board = squareSize * 8;
  const fontSize = squareSize * 0.34;
  // Sized for its text, kept over the board, its tail always under the king.
  const width = Math.min(squareSize * 4.8, Math.max(squareSize * 1.5, text.length * fontSize * 0.56 + squareSize * 0.6));
  const margin = squareSize * 0.25;
  const left = Math.min(Math.max(scene.king.x, width / 2 - margin), board - width / 2 + margin) - width / 2;
  const tail = squareSize * 0.24;
  const tailLeft = Math.min(Math.max(scene.king.x - left - tail / 2, tail), width - 2 * tail);
  const gap = squareSize * 0.46;
  const place = scene.below ? { top: scene.king.y + gap } : { bottom: board - (scene.king.y - gap) };

  const style = useAnimatedStyle(() => {
    const p = progress.get();
    if (p <= 0 || p >= 1) return { opacity: 0 };
    // Pops out of the king, holds, shrinks away.
    const shown = clamp01(p / 0.15);
    const pop = shown < 1 ? 0.4 + 0.75 * easeOutCubic(shown) : 1.15 - 0.15 * clamp01((p - 0.15) / 0.1);
    const gone = clamp01((p - 0.85) / 0.15);
    return { opacity: 1 - gone, transform: [{ scale: pop * (1 - 0.3 * gone) }] };
  });

  return (
    <Animated.View style={[styles.part, { left, width }, place, style]}>
      <View style={[styles.tail, { left: tailLeft, width: tail, height: tail }, scene.below ? { top: -tail / 2 } : { bottom: -tail / 2 }]} />
      <View style={styles.bubble}>
        <Text allowFontScaling={false} numberOfLines={2} style={[styles.bubbleText, { fontSize, lineHeight: Math.round(fontSize * 1.25) }]}>
          {text}
        </Text>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  part: { position: "absolute" },
  flag: { transformOrigin: "bottom" },
  mirrored: { transform: [{ scaleX: -1 }] },
  tail: { position: "absolute", backgroundColor: boardColors.bubble, transform: [{ rotate: "45deg" }] },
  bubble: {
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 14,
    backgroundColor: boardColors.bubble,
    borderBottomWidth: 3,
    borderBottomColor: puzzleColors.effectOutline,
  },
  bubbleText: { fontFamily: playFonts.bodyBold, color: boardColors.bubbleText, textAlign: "center", includeFontPadding: false },
});
