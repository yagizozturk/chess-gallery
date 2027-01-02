import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { StyleSheet, Text, View } from "react-native";
import Animated, { FadeIn, useAnimatedStyle, useSharedValue, withSequence, withSpring, withTiming, ZoomIn } from "react-native-reanimated";
import Svg, { Path } from "react-native-svg";

import { type BoardEvents, eventOf } from "@/features/puzzle/board/effects/events";
import { useMoments, useTimers } from "@/features/puzzle/board/effects/layout";
import { type BubbleLine, bubbleLinesOf, scheduleBubbleLines } from "@/features/puzzle/mentor/bubble-lines";
import { Master } from "@/features/puzzle/mentor/master";
import type { MasterWatch } from "@/features/puzzle/mentor/master-cues";
import { playFonts, puzzleColors } from "@/theme";

// =================================================================================================
// The mentor over the board (specs/020-mentor-bubble): the Master (master.tsx) leans on the board's
// frame, reacts to the puzzle's moments and talks in a bubble drawn here. The bubble always says the
// status ("White to play", "Correct!"); with the board effects on, the game's texts (CHECKMATE!,
// COMBO x3) take their turns in it first. While the Master's voice says a line (specs/031-character-voice)
// the bubble says that line, in the player's language, over both, unless the status is one to keep.
// Screen readers hear the status only.
// =================================================================================================

/** The Master's canvas on screen: his artboard is 480 x 480. */
const CANVAS_SIZE = 160;
/** The empty sides of the canvas (at rest he stands in x 98–401 of 480): left out of the row. */
const CANVAS_SIDE = 0.2;
/** The empty top of the canvas (his hair starts at y 37), left out of the row. */
const CANVAS_TOP = 0.07;
/** Where the body ends, from the canvas' bottom (y 417 of 480): there the board's frame starts, and the hands rest on it. */
const BODY_END = 0.13;
const BUBBLE_HEIGHT = 78;
const BUBBLE_PADDING = 16;
/** A bubble this narrow (a small phone) takes a sentence on four lines: on three it would be tiny. */
const NARROW_BUBBLE = 170;
const TAIL_WIDTH = 22;
const TAIL_HEIGHT = 20;
/** Between the Master and the bubble. */
const TAIL_ROOM = TAIL_WIDTH - 4;
const ROW_LEFT = 16;
const ROW_RIGHT = 4;
// The bubble's height is fixed, so its text may only grow so much; four lines fill it already.
const MAX_FONT_SCALE = 1.3;
const NARROW_FONT_SCALE = 1.1;

export type MentorStatus = {
  text: string;
  tone: "plain" | "correct" | "wrong";
  /** A sentence to read, not a call: smaller letters, on three lines (four in a narrow bubble). */
  long?: boolean;
  /** No game text takes its place (the first puzzle's greeting, specs/037-first-open). */
  alone?: boolean;
  /** To be read: the voice is heard but its line does not take the bubble, nor does the combo. "CHECKMATE!" still comes first. */
  keep?: boolean;
};

type MentorProps = {
  /** The effects' stream; null when the effects are off (the bubble says the status only). */
  events: BoardEvents | null;
  status: MentorStatus;
  /** The puzzle's moments the Master reacts to. */
  watch: MasterWatch;
  width: number;
  /** The line the Master's voice says now, translated; null when he is not speaking. */
  voiceText?: string | null;
};

// A wrong move is said in the plain colour, not in red.
const TONE_COLORS: Record<MentorStatus["tone"], string> = {
  plain: puzzleColors.bubbleText,
  correct: puzzleColors.bubbleCorrect,
  wrong: puzzleColors.bubbleText,
};

const LINE_COLORS: Record<BubbleLine["kind"], string> = {
  label: puzzleColors.bubbleLabel,
  combo: puzzleColors.bubbleCombo,
};

export function Mentor({ events, status, watch, width, voiceText: voiceLine = null }: MentorProps) {
  const { t } = useTranslation();
  const line = useBubbleLine(events);
  const voiceText = status.keep ? null : voiceLine;
  const said = status.alone || (status.keep && line?.line.kind === "combo") ? null : line;
  const pop = useSharedValue(1);

  const lineText = (line: BubbleLine) => {
    switch (line.kind) {
      case "label":
        return t(`puzzle.effects.labels.${line.label}`);
      case "combo":
        return t("puzzle.effects.combo", { count: line.count });
    }
  };
  const text = voiceText ?? (said ? lineText(said.line) : status.text);
  const color = voiceText ? puzzleColors.bubbleText : said ? LINE_COLORS[said.line.kind] : TONE_COLORS[status.tone];
  const big = voiceText === null && said !== null;
  const long = voiceText === null && said === null && status.long;
  const bubbleWidth = width - ROW_LEFT - ROW_RIGHT - CANVAS_SIZE * (1 - 2 * CANVAS_SIDE) - TAIL_ROOM;
  const narrow = long && bubbleWidth < NARROW_BUBBLE;

  // Each game text makes the bubble swell a little.
  useEffect(() => {
    if (said) pop.set(withSequence(withTiming(1.07, { duration: 110 }), withSpring(1, { damping: 9, stiffness: 260 })));
  }, [said, pop]);
  const popStyle = useAnimatedStyle(() => ({ transform: [{ scale: pop.get() }] }));

  return (
    <View style={[styles.row, { width, marginBottom: -BODY_END * CANVAS_SIZE }]}>
      <Master watch={watch} said={text} style={styles.master} />
      <Animated.View
        style={[styles.bubble, narrow ? styles.narrowBubble : null, { marginBottom: 0.18 * CANVAS_SIZE }, popStyle]}
        accessible
        accessibilityRole="text"
        accessibilityLabel={status.text}
        accessibilityLiveRegion="polite"
      >
        <Svg width={TAIL_WIDTH} height={TAIL_HEIGHT} viewBox="0 0 22 20" style={styles.tail}>
          <Path d="M22 1 C 16 9, 9 15, 0 19 C 9 19.5, 17 17.5, 22 14 Z" fill={puzzleColors.bubble} />
        </Svg>
        <Animated.View
          key={voiceText ? `voice${voiceText}` : said ? `line${said.id}` : `status${text}`}
          entering={big ? ZoomIn.springify().damping(14) : FadeIn.duration(180)}
          style={styles.textBox}
        >
          <Text
            numberOfLines={narrow ? 4 : long ? 3 : 2}
            adjustsFontSizeToFit
            minimumFontScale={0.55}
            maxFontSizeMultiplier={narrow ? NARROW_FONT_SCALE : MAX_FONT_SCALE}
            style={[styles.text, big ? styles.bigText : null, long ? styles.longText : null, narrow ? styles.narrowText : null, { color }]}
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
  row: { flexDirection: "row", alignItems: "center", paddingLeft: ROW_LEFT, paddingRight: ROW_RIGHT },
  // The canvas' empty top and sides left out of the row; drawn over the bubble, so a pointing hand or a raised arm is not hidden by it.
  master: {
    width: CANVAS_SIZE,
    height: CANVAS_SIZE,
    marginTop: -CANVAS_TOP * CANVAS_SIZE,
    marginHorizontal: -CANVAS_SIDE * CANVAS_SIZE,
    zIndex: 1,
  },
  bubble: {
    flex: 1,
    height: BUBBLE_HEIGHT,
    // Beside the face, not the hands (marginBottom, by the canvas).
    marginLeft: TAIL_ROOM,
    paddingHorizontal: BUBBLE_PADDING,
    justifyContent: "center",
    borderRadius: 30,
    backgroundColor: puzzleColors.bubble,
  },
  narrowBubble: { paddingHorizontal: 11 },
  tail: { position: "absolute", left: -TAIL_ROOM, bottom: 10 },
  textBox: { alignItems: "center" },
  text: { fontFamily: playFonts.heading, fontSize: 24, lineHeight: 29, textAlign: "center", includeFontPadding: false },
  longText: { fontFamily: playFonts.bodyBold, fontSize: 17, lineHeight: 21 },
  narrowText: { fontSize: 14, lineHeight: 17 },
  bigText: { fontSize: 32, lineHeight: 38 },
});
