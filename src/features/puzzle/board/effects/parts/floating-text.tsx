import { memo, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { StyleSheet } from "react-native";
import Animated, { useAnimatedStyle, useSharedValue } from "react-native-reanimated";

import { comboShown } from "@/features/puzzle/board/effects/combo";
import { eventOf } from "@/features/puzzle/board/effects/events";
import { easeOutCubic, type EffectLayerProps, envelope, squareCenter, useMoments, useTimers } from "@/features/puzzle/board/effects/layout";
import { after, linear, to } from "@/features/puzzle/board/effects/motion";
import { EffectText } from "@/features/puzzle/board/effects/parts/effect-text";
import { FLOAT_TEXT_MS } from "@/features/puzzle/board/effects/timing";
import { puzzleColors } from "@/theme";

// =================================================================================================
// Texts that rise from a square and fade (specs/019-board-effects): "MATERIAL +9" over a queen or rook
// the player took (FR-006), "x2", "x3"… over the piece of a right move in a row (FR-008). A text is
// mounted once per event and starts unseen, so an old text never shows for a frame.
// =================================================================================================

/** Texts on screen at once, at most. */
const MAX_TEXTS = 4;
/** How far past the board's edge a text may stand, in squares. */
const OVERHANG = 0.3;

type FloatingTextItem = {
  id: number;
  text: string;
  color: string;
  /** Where the text starts, its middle, in points from the board's top left corner. */
  x: number;
  y: number;
  width: number;
  fontSize: number;
  /** How far it rises, in points. */
  rise: number;
  at: number;
};

export const FloatingTexts = memo(function FloatingTexts({ events, squareSize, orientation }: EffectLayerProps) {
  const { t } = useTranslation();
  const [items, setItems] = useState<FloatingTextItem[]>([]);
  const timers = useTimers();
  const nextId = useRef(0);

  const place = (square: Parameters<typeof squareCenter>[0], widthSquares: number, lift: number) => {
    const center = squareCenter(square, squareSize, orientation);
    const width = squareSize * widthSquares;
    const board = squareSize * 8;
    const margin = squareSize * OVERHANG;
    // Kept over the board: a text on the a-file must not run off the screen.
    const x = Math.min(Math.max(center.x, width / 2 - margin), board - width / 2 + margin);
    return { x, y: center.y - lift * squareSize, width };
  };

  useMoments(events, (moment) => {
    if (eventOf(moment, "reset")) {
      timers.clear();
      setItems([]);
      return;
    }
    const added: FloatingTextItem[] = [];
    const capture = eventOf(moment, "capture");
    if (capture?.big) {
      added.push({
        id: nextId.current++,
        text: t("puzzle.effects.material", { value: capture.value }),
        color: puzzleColors.material,
        ...place(capture.square, 3.6, 0.15),
        fontSize: squareSize * 0.46,
        rise: squareSize * 0.95,
        at: capture.at,
      });
    }
    const correct = eventOf(moment, "correct");
    if (correct && comboShown(correct.combo)) {
      added.push({
        id: nextId.current++,
        text: t("puzzle.effects.comboStep", { count: correct.combo }),
        color: puzzleColors.combo,
        // Over the piece; higher when "MATERIAL" rises from the same square.
        ...place(correct.square, 1.8, added.length > 0 ? 0.95 : 0.45),
        fontSize: squareSize * 0.62,
        rise: squareSize * 0.75,
        at: correct.at,
      });
    }
    if (added.length === 0) return;
    setItems((current) => [...current, ...added].slice(-MAX_TEXTS));
    for (const item of added) {
      timers.later(item.at + FLOAT_TEXT_MS + 100, () => setItems((current) => current.filter((other) => other.id !== item.id)));
    }
  });

  return (
    <>
      {items.map((item) => (
        <FloatingText key={item.id} item={item} />
      ))}
    </>
  );
});

function FloatingText({ item }: { item: FloatingTextItem }) {
  const progress = useSharedValue(0);
  const height = Math.round(item.fontSize * 1.5);

  useEffect(() => {
    progress.set(after(item.at, to(1, FLOAT_TEXT_MS, linear)));
  }, [item.at, progress]);

  const style = useAnimatedStyle(() => {
    const p = progress.get();
    if (p <= 0 || p >= 1) return { opacity: 0 };
    // Pops in a little too big, settles, rises and fades.
    const pop = p < 0.12 ? 0.5 + 0.75 * (p / 0.12) : p < 0.22 ? 1.25 - 0.25 * ((p - 0.12) / 0.1) : 1;
    return {
      opacity: envelope(p, 0.06, 0.62),
      transform: [{ translateY: -item.rise * easeOutCubic(p) }, { scale: pop }],
    };
  });

  return (
    <Animated.View style={[styles.text, { left: item.x - item.width / 2, top: item.y - height / 2, width: item.width, height }, style]}>
      <EffectText text={item.text} size={item.fontSize} color={item.color} />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  text: { position: "absolute", alignItems: "center", justifyContent: "center" },
});
