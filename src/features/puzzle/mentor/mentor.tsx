import { Image, type ImageSource } from "expo-image";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { StyleSheet, Text, View } from "react-native";
import Animated, { FadeIn, useAnimatedStyle, useSharedValue, withSequence, withSpring, withTiming, ZoomIn } from "react-native-reanimated";
import Svg, { Path } from "react-native-svg";

import { type BoardEvents, eventOf } from "@/features/puzzle/board/effects/events";
import { useMoments, useTimers } from "@/features/puzzle/board/effects/layout";
import { type BubbleLine, bubbleLinesOf, scheduleBubbleLines } from "@/features/puzzle/mentor/bubble-lines";
import { playFonts, puzzleColors } from "@/theme";

// =================================================================================================
// The mentor over the board (specs/020-mentor-bubble): the character leans on the board's frame and
// talks in a bubble drawn here. The bubble always says the status ("White to play", "Correct!"); with
// the board effects on, the game's texts (FORK!, CHECKMATE!, COMBO x3, the solving move) take their
// turns in it first. Screen readers hear the status only.
// =================================================================================================

const MENTOR_ART: ImageSource = require("../../../../assets/puzzle/mentor.png");
/** The art's size on screen; its width keeps the PNG's shape (298 x 402, cropped from assets/char/old-father.png). */
const MENTOR_HEIGHT = 130;
const MENTOR_WIDTH = Math.round((MENTOR_HEIGHT * 298) / 402);
/** How far the art comes down over the board's frame: the body ends on its edge, the hands rest on it. */
export const MENTOR_OVERLAP = 8;
const BUBBLE_HEIGHT = 78;
const TAIL_WIDTH = 22;
const TAIL_HEIGHT = 20;
// The bubble's height is fixed, so its text may only grow so much.
const MAX_FONT_SCALE = 1.3;

export type MentorStatus = { text: string; tone: "plain" | "correct" | "wrong" };

type MentorProps = {
  /** The effects' stream; null when the effects are off (the bubble says the status only). */
  events: BoardEvents | null;
  status: MentorStatus;
  width: number;
};

const TONE_COLORS: Record<MentorStatus["tone"], string> = {
  plain: puzzleColors.bubbleText,
  correct: puzzleColors.bubbleCorrect,
  wrong: puzzleColors.bubbleWrong,
};

const LINE_COLORS: Record<BubbleLine["kind"], string> = {
  label: puzzleColors.bubbleLabel,
  combo: puzzleColors.bubbleCombo,
  notation: puzzleColors.bubbleText,
};

export function Mentor({ events, status, width }: MentorProps) {
  const { t } = useTranslation();
  const said = useBubbleLine(events);
  const pop = useSharedValue(1);

  const lineText = (line: BubbleLine) => {
    switch (line.kind) {
      case "label":
        return t(`puzzle.effects.labels.${line.label}`);
      case "combo":
        return t("puzzle.effects.combo", { count: line.count });
      case "notation":
        return line.notation;
    }
  };
  const text = said ? lineText(said.line) : status.text;
  const color = said ? LINE_COLORS[said.line.kind] : TONE_COLORS[status.tone];
  const big = said !== null && said.line.kind !== "notation";

  // Each game text makes the bubble swell a little.
  useEffect(() => {
    if (said) pop.set(withSequence(withTiming(1.07, { duration: 110 }), withSpring(1, { damping: 9, stiffness: 260 })));
  }, [said, pop]);
  const popStyle = useAnimatedStyle(() => ({ transform: [{ scale: pop.get() }] }));

  return (
    <View style={[styles.row, { width }]}>
      <Image source={MENTOR_ART} style={styles.mentor} contentFit="contain" accessible={false} />
      <Animated.View
        style={[styles.bubble, popStyle]}
        accessible
        accessibilityRole="text"
        accessibilityLabel={status.text}
        accessibilityLiveRegion="polite"
      >
        <Svg width={TAIL_WIDTH} height={TAIL_HEIGHT} viewBox="0 0 22 20" style={styles.tail}>
          <Path d="M22 1 C 16 9, 9 15, 0 19 C 9 19.5, 17 17.5, 22 14 Z" fill={puzzleColors.bubble} />
        </Svg>
        <Animated.View
          key={said ? `line${said.id}` : `status${text}`}
          entering={said ? ZoomIn.springify().damping(14) : FadeIn.duration(180)}
          style={styles.textBox}
        >
          <Text
            numberOfLines={2}
            adjustsFontSizeToFit
            minimumFontScale={0.55}
            maxFontSizeMultiplier={MAX_FONT_SCALE}
            style={[styles.text, big ? styles.bigText : null, { color }]}
          >
            {text}
          </Text>
        </Animated.View>
      </Animated.View>
    </View>
  );
}

/** The game text the bubble says now, or null for the status. */
function useBubbleLine(events: BoardEvents | null): { id: number; line: BubbleLine } | null {
  const [said, setSaid] = useState<{ id: number; line: BubbleLine } | null>(null);
  const timers = useTimers();
  const nextId = useRef(0);
  /** When the lines already given are all said (Date.now()). */
  const busyUntil = useRef(0);

  useMoments(events, (moment) => {
    if (eventOf(moment, "reset")) {
      timers.clear();
      busyUntil.current = 0;
      setSaid(null);
      return;
    }
    const lines = bubbleLinesOf(moment);
    if (lines.length === 0) return;
    const now = Date.now();
    const timed = scheduleBubbleLines(lines, busyUntil.current - now);
    for (const { line, start, end } of timed) {
      const id = nextId.current++;
      timers.later(start, () => setSaid({ id, line }));
      timers.later(end, () => setSaid((current) => (current?.id === id ? null : current)));
    }
    busyUntil.current = now + timed[timed.length - 1]!.end;
  });

  // The effects turned off: the status only.
  useEffect(() => {
    if (events) return;
    timers.clear();
    busyUntil.current = 0;
    setSaid(null);
  }, [events, timers]);

  return said;
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", paddingLeft: 16, paddingRight: 4 },
  mentor: { width: MENTOR_WIDTH, height: MENTOR_HEIGHT },
  bubble: {
    flex: 1,
    height: BUBBLE_HEIGHT,
    // Beside the face, not the hands.
    marginBottom: MENTOR_HEIGHT * 0.22,
    marginLeft: TAIL_WIDTH - 4,
    paddingHorizontal: 16,
    justifyContent: "center",
    borderRadius: 30,
    backgroundColor: puzzleColors.bubble,
  },
  tail: { position: "absolute", left: -TAIL_WIDTH + 4, bottom: 10 },
  textBox: { alignItems: "center" },
  text: { fontFamily: playFonts.heading, fontSize: 24, lineHeight: 29, textAlign: "center", includeFontPadding: false },
  bigText: { fontSize: 32, lineHeight: 38 },
});
