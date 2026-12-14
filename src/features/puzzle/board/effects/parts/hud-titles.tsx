import { memo, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { StyleSheet } from "react-native";
import Animated, { useAnimatedStyle, useSharedValue } from "react-native-reanimated";

import { type BoardEvents, eventOf } from "@/features/puzzle/board/effects/events";
import { clamp01, easeOutCubic, envelope, useMoments, useTimers } from "@/features/puzzle/board/effects/layout";
import { after, linear, to } from "@/features/puzzle/board/effects/motion";
import { EffectText } from "@/features/puzzle/board/effects/parts/effect-text";
import { BRILLIANT_MS, LABEL_MS } from "@/features/puzzle/board/effects/timing";
import { puzzleColors } from "@/theme";

// =================================================================================================
// Big titles over the board's top quarter (specs/019-board-effects): the theme's label ("FORK!",
// "CHECKMATE!", FR-012) and the solving move's notation ("25. Bf6!!", FR-014). They stand still while
// the camera moves the board. A new moment's titles replace the last ones.
// =================================================================================================

type Title = { id: number; text: string; label: boolean; row: number; at: number; ms: number };

/** Each title's row, in squares. */
const ROW = 1.2;

export const HudTitles = memo(function HudTitles({ events, squareSize }: { events: BoardEvents | null; squareSize: number }) {
  const { t } = useTranslation();
  const [titles, setTitles] = useState<Title[]>([]);
  const timers = useTimers();
  const nextId = useRef(0);

  useMoments(events, (moment) => {
    if (eventOf(moment, "reset")) {
      timers.clear();
      setTitles([]);
      return;
    }
    const theme = eventOf(moment, "theme");
    const solved = eventOf(moment, "solved");
    const added: Title[] = [];
    if (theme) {
      added.push({ id: nextId.current++, text: t(`puzzle.effects.labels.${theme.label}`), label: true, row: 0, at: theme.at, ms: LABEL_MS });
    }
    if (solved?.notation) {
      // Under the label when both come at once.
      added.push({ id: nextId.current++, text: solved.notation, label: false, row: added.length, at: solved.at, ms: BRILLIANT_MS });
    }
    if (added.length === 0) return;
    setTitles(added);
    const ids = new Set(added.map(({ id }) => id));
    const last = Math.max(...added.map(({ at, ms }) => at + ms));
    timers.later(last + 100, () => setTitles((current) => current.filter(({ id }) => !ids.has(id))));
  });

  // The effects turned off: no titles.
  useEffect(() => {
    if (!events) setTitles([]);
  }, [events]);

  return (
    <>
      {titles.map((title) => (
        <HudTitle key={title.id} title={title} squareSize={squareSize} />
      ))}
    </>
  );
});

function HudTitle({ title, squareSize }: { title: Title; squareSize: number }) {
  const progress = useSharedValue(0);
  const height = squareSize * ROW;
  const lift = squareSize * 0.3;
  const tilt = title.label ? -4 : 0;

  useEffect(() => {
    progress.set(after(title.at, to(1, title.ms, linear)));
  }, [progress, title.at, title.ms]);

  const style = useAnimatedStyle(() => {
    const p = progress.get();
    if (p <= 0 || p >= 1) return { opacity: 0 };
    // Slams in from big, holds, drifts up as it goes.
    const slam = clamp01(p / 0.12);
    const scale = slam < 1 ? 1.8 - 0.9 * easeOutCubic(slam) : 0.9 + 0.1 * clamp01((p - 0.12) / 0.1);
    return {
      opacity: envelope(p, 0.05, 0.8),
      transform: [{ translateY: -lift * clamp01((p - 0.8) / 0.2) }, { rotate: `${tilt}deg` }, { scale }],
    };
  });

  return (
    <Animated.View style={[styles.title, { top: title.row * height, height }, style]}>
      <EffectText
        text={title.text}
        size={squareSize * (title.label ? 0.95 : 0.6)}
        color={title.label ? puzzleColors.label : puzzleColors.notation}
        edge={title.label ? puzzleColors.labelEdge : puzzleColors.effectOutline}
      />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  title: { position: "absolute", left: 0, right: 0, alignItems: "center", justifyContent: "center" },
});
