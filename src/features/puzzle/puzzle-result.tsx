import { useAudioPlayer } from "expo-audio";
import * as Haptics from "expo-haptics";
import { SymbolView } from "expo-symbols";
import { useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, StyleSheet, useWindowDimensions, View } from "react-native";
import Animated, {
  cancelAnimation,
  Easing,
  FadeIn,
  useAnimatedReaction,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withSequence,
  withTiming,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { scheduleOnRN } from "react-native-worklets";

import type { JourneySection, SaveAttemptResult } from "@/api/types";
import { AppText } from "@/components/app-text";
import { HeadingGlyphs } from "@/components/heading-glyphs";
import { TileMosaic } from "@/features/map/tile-mosaic";
import { PuzzleButton } from "@/features/puzzle/puzzle-ui";
import { formatNet, formatSolveTime, resultView } from "@/features/puzzle/result-notes";
import { fillPlan, RESULT_TIMING } from "@/features/puzzle/result-timing";
import { useSoundEnabled } from "@/features/settings/sound-setting";
import { withButtonSound } from "@/features/sound/button-sound";
import { PaintTube } from "@/features/titles/paint-tube";
import { tubeShape } from "@/features/titles/tube-path";
import { type BrushRules, fillLegs, placeAt } from "@/features/titles/title-rules";
import { useTitleText } from "@/features/titles/use-title-text";
import { colors, darkMapColors, playFonts, spacing } from "@/theme";

// The result screen (specs/035-title-bar): over the whole puzzle screen once the attempt is saved (and the
// board's celebration is over). One thing at a time: the painting, large, its new tile opening; then it shrinks
// under the title and the paint tube takes the middle, the number counting in its bowl while the paint
// rises or sinks; then the player's title and what is left to the next level. A tap jumps to the end.
// The clock is in result-timing.ts. No confetti here: that is for a new title (title-celebration.tsx).

const REWARD = require("../../../assets/audio/combo_x3.wav");

/** The content's width on a wide screen. */
const MAX_CONTENT = 460;
/** The painting's cream frame: heavy enough to still be one when small. */
const PAINTING_FRAME = 8;
const FRAME_EDGE = 5;
/** What the painting shrinks to under the title. */
const SMALL = 0.4;
const MAX_TUBE = 320;
const MIN_TUBE = 130;
const BONUS_HEIGHT = 28;
// The heights are fixed so everything fits an iPhone SE, so the text may only grow so much.
const MAX_FONT_SCALE = 1.2;

type PuzzleResultProps = {
  visible: boolean;
  result: SaveAttemptResult | null;
  /** The attempt's accuracy (0–100) as the app counts it; the server's figure wins when it sends one. */
  accuracy: number;
  /** The puzzle's section from the journey, for the painting; null when it is not known. */
  section: JourneySection | null;
  /** The titles' rules, from the journey; without them (an older server) there is no tube. */
  rules: BrushRules | undefined;
  /** The brush total the app knows, for a result that carries none (offline). */
  coins: number;
  /** A tile image failed to load (most likely an expired signed URL): ask for fresh URLs. */
  onUrlExpired: () => void;
  onContinue: () => void;
  /** The same puzzle again, from the start (nothing to win or lose: the server counts only the first time). */
  onPlayAgain: () => void;
};

/**
 * The full screen after a solve, or a puzzle given up, over the puzzle screen. Only Continue, Play again or
 * Android back (handled by the puzzle screen) take it away; they work from the first moment.
 */
export function PuzzleResult({ visible, result, ...rest }: PuzzleResultProps) {
  if (!visible || !result) return null;
  return <Result result={result} {...rest} />;
}

function Result({ result, accuracy, section, rules, coins, onUrlExpired, onContinue, onPlayAgain }: Omit<PuzzleResultProps, "visible" | "result"> & { result: SaveAttemptResult }) {
  const { t } = useTranslation();
  const titleText = useTitleText();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const still = useReducedMotion();
  const soundOn = useSoundEnabled();
  const reward = useAudioPlayer(REWARD);

  const view = resultView(result);
  const pending = result.pending === true;
  const before = result.balance?.before ?? coins;
  const after = result.balance?.after ?? coins;
  const legs = useMemo(() => (rules ? fillLegs(before, after, rules) : null), [before, after, rules]);
  const plan = useMemo(() => fillPlan(legs ?? []), [legs]);

  // The stage: what the title above and the words and buttons below leave. Nothing starts before it is known.
  const [room, setRoom] = useState(0);
  const contentWidth = Math.min(width - 2 * spacing.xl, MAX_CONTENT);
  const painting = section !== null && section.status !== "locked" ? paintingSize(section, contentWidth, room) : null;
  /** The painting has the stage to itself first. */
  const large = painting !== null && view.opensTile;
  const smallHeight = painting ? painting.outerHeight * SMALL : 0;
  const below = painting ? smallHeight + spacing.lg : 0;
  const tubeHeight = Math.round(Math.max(MIN_TUBE, Math.min(MAX_TUBE, room - below - spacing.md)));

  // The bowl in the stage, for the word beside it.
  const shape = tubeShape(tubeHeight);
  const bowl = { radius: shape.bowlRadius, y: below + (room - below - tubeHeight) / 2 + shape.bowlY };

  const [done, setDone] = useState(still);
  const [count, setCount] = useState(still ? 1 : 0);
  const shrink = useSharedValue(still || !large ? 1 : 0);
  const tube = useSharedValue(still ? 1 : 0);
  const fill = useSharedValue(0);
  const shine = useSharedValue(0);
  const stir = useSharedValue(0);
  const counter = useSharedValue(still ? 1 : 0);
  const words = useSharedValue(still ? 1 : 0);

  const net = view.net ?? 0;
  /** The number counts in whole brushes: the screen is drawn again only when it changes. */
  const counts = Math.max(1, Math.abs(net));
  useAnimatedReaction(
    () => Math.round(counter.value * counts) / counts,
    (value, previous) => {
      if (value !== previous) scheduleOnRN(setCount, value);
    },
  );

  // What is earned always sounds and feels the same, once.
  const rewarded = useRef(false);
  const giveReward = () => {
    if (rewarded.current || net <= 0) return;
    rewarded.current = true;
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
    if (!soundOn) return;
    try {
      reward
        .seekTo(0)
        .then(() => reward.play())
        .catch(() => undefined);
    } catch {
      // A missed sound is fine, a crash is not.
    }
  };

  const last = legs?.[legs.length - 1]?.to ?? 0;
  const finish = () => {
    for (const value of [shrink, tube, fill, shine, stir, counter, words]) cancelAnimation(value);
    shrink.value = 1;
    tube.value = 1;
    fill.value = last;
    shine.value = 0;
    stir.value = withTiming(0, { duration: 300 });
    counter.value = 1;
    words.value = 1;
    giveReward();
    setDone(true);
  };

  const ready = room > 0;
  useEffect(() => {
    if (!ready) return;
    if (still) {
      finish();
      return;
    }
    const T = RESULT_TIMING;
    const ease = Easing.inOut(Easing.cubic);
    const shrinkAt = large ? T.paintingMs : 0;
    const fillAt = shrinkAt + T.shrinkMs;
    shrink.value = large ? withDelay(shrinkAt, withTiming(1, { duration: T.shrinkMs, easing: ease })) : 1;
    // Once the painting is out of its way.
    const tubeMs = large ? T.shrinkMs / 2 : T.shrinkMs;
    tube.value = withDelay(fillAt - tubeMs, withTiming(1, { duration: tubeMs, easing: Easing.out(Easing.cubic) }));

    fill.value = legs?.[0]?.from ?? 0;
    const { moves, totalMs } = plan;
    if (moves.length > 0) {
      fill.value = withDelay(fillAt, withSequence(...moves.map((move) => withTiming(move.to, { duration: move.ms, easing: ease }))));
      shine.value = withDelay(fillAt, withSequence(...moves.map((move) => withTiming(move.kind === "shine" ? 1 : 0, { duration: move.ms }))));
    }
    stir.value = withDelay(fillAt, withSequence(withTiming(1, { duration: 300 }), withDelay(Math.max(0, totalMs - 600), withTiming(0, { duration: 700 }))));
    counter.value = withDelay(fillAt, withTiming(1, { duration: totalMs, easing: Easing.out(Easing.cubic) }));
    words.value = withDelay(fillAt + totalMs, withTiming(1, { duration: T.wordsMs }));

    const timers = [setTimeout(giveReward, fillAt), setTimeout(() => setDone(true), fillAt + totalMs + T.wordsMs)];
    return () => timers.forEach(clearTimeout);
    // Once per showing, as soon as the stage is laid out.
  }, [ready]);

  const paintingStyle = useAnimatedStyle(() => {
    // Large in the middle of the stage, small at its top.
    const travel = smallHeight / 2 - room / 2;
    return { transform: [{ translateY: travel * shrink.value }, { scale: 1 - (1 - SMALL) * shrink.value }] };
  });
  const tubeStyle = useAnimatedStyle(() => ({ opacity: tube.value, transform: [{ scale: 0.85 + 0.15 * tube.value }] }));
  const bonusStyle = useAnimatedStyle(() => ({ opacity: words.value }));
  const wordsStyle = useAnimatedStyle(() => ({ opacity: words.value }));

  const place = rules ? placeAt(after, rules) : null;
  const title = place ? titleText.full(place) : null;
  const toNext = place ? titleText.next(after, place) : null;
  const time = formatSolveTime(result.duration_ms / 1000);
  const timeText = "minutes" in time ? `${time.minutes}:${String(time.seconds).padStart(2, "0")}` : t("puzzle.result.seconds", { count: time.seconds });
  const shownAccuracy = Math.round(result.coins.breakdown?.accuracy ?? accuracy);
  // A puzzle given up has no accuracy worth a word.
  const facts = view.heading === "quit" ? timeText : t("puzzle.result.timeAccuracy", { time: timeText, accuracy: shownAccuracy });
  const spokenNet = view.net === null ? null : t("puzzle.result.netA11y", { count: Math.abs(view.net), net: formatNet(view.net) });

  return (
    <Animated.View entering={FadeIn.duration(250)} style={styles.screen} accessibilityViewIsModal>
      <Pressable style={StyleSheet.absoluteFill} onPress={done ? undefined : finish} accessible={false} />
      <View
        pointerEvents="box-none"
        style={[styles.content, { width: contentWidth, paddingTop: insets.top + spacing.lg, paddingBottom: insets.bottom + spacing.lg }]}
      >
        <AppText style={styles.heading} accessibilityRole="header" numberOfLines={1} adjustsFontSizeToFit maxFontSizeMultiplier={MAX_FONT_SCALE}>
          <HeadingGlyphs>{t(`puzzle.result.headings.${view.heading}`)}</HeadingGlyphs>
        </AppText>

        <View pointerEvents="none" style={styles.stage} onLayout={(event) => setRoom(Math.round(event.nativeEvent.layout.height))}>
          {ready && painting && section ? (
            <Animated.View
              style={[styles.painting, { top: (room - painting.outerHeight) / 2 }, paintingStyle]}
              accessible
              accessibilityRole="image"
              accessibilityLabel={t(view.opensTile ? "puzzle.result.painting" : "puzzle.result.paintingSoFar")}
            >
              <View style={styles.canvas}>
                <TileMosaic
                  rows={section.grid_rows}
                  cols={section.grid_cols}
                  width={painting.width}
                  height={painting.height}
                  tiles={section.tiles}
                  fullImageUrl={section.painting.full_image_url}
                  revealed={section.guessed_correctly}
                  onUrlExpired={onUrlExpired}
                  // Skipped (or Reduce Motion): the tile is simply open.
                  liftTileIndex={section.guessed_correctly || done ? null : result.revealed_tile_index}
                  liftHoldMs={RESULT_TIMING.clothHoldMs}
                  liftMs={RESULT_TIMING.clothLiftMs}
                />
              </View>
            </Animated.View>
          ) : null}
          {ready && legs ? (
            <Animated.View
              style={[styles.tube, { top: below }, tubeStyle]}
              accessible
              accessibilityLabel={[spokenNet, view.bonus ? t("puzzle.result.bonus") : null, pending ? t("offline.pending") : null].filter(Boolean).join(", ") || undefined}
            >
              <PaintTube height={tubeHeight} fill={fill} shine={shine} stir={stir} still={still}>
                {pending ? (
                  <SymbolView name={{ ios: "clock.fill", android: "schedule" }} size={30} tintColor={colors.text} />
                ) : view.net !== null ? (
                  <AppText style={styles.net} numberOfLines={1} adjustsFontSizeToFit maxFontSizeMultiplier={MAX_FONT_SCALE}>
                    {formatNet(Math.round(view.net * count))}
                  </AppText>
                ) : null}
              </PaintTube>
            </Animated.View>
          ) : null}
          {ready && legs && view.bonus ? (
            <Animated.View style={[styles.bonusPlace, { left: contentWidth / 2 + bowl.radius + spacing.sm, top: bowl.y - BONUS_HEIGHT / 2 }, bonusStyle]}>
              <View style={styles.bonus}>
                <AppText style={styles.bonusText} numberOfLines={1} maxFontSizeMultiplier={MAX_FONT_SCALE}>
                  {t("puzzle.result.bonus")}
                </AppText>
              </View>
            </Animated.View>
          ) : null}
        </View>

        <Animated.View pointerEvents="none" style={[styles.words, wordsStyle]}>
          {title ? (
            <AppText style={styles.title} numberOfLines={1} adjustsFontSizeToFit maxFontSizeMultiplier={MAX_FONT_SCALE}>
              {title}
            </AppText>
          ) : null}
          <AppText style={styles.line} numberOfLines={2} adjustsFontSizeToFit maxFontSizeMultiplier={MAX_FONT_SCALE}>
            {pending ? t("offline.resultPending") : toNext}
          </AppText>
          <AppText style={[styles.line, styles.facts]} numberOfLines={1} maxFontSizeMultiplier={MAX_FONT_SCALE}>
            {facts}
          </AppText>
        </Animated.View>

        <View pointerEvents="box-none" style={styles.buttons}>
          <PuzzleButton title={t("puzzle.result.continue")} onPress={onContinue} />
          {/* Offline the replay waits for the sync: its row stays, so nothing moves. */}
          <View style={styles.againRow}>
            {pending ? null : (
              <Pressable
                onPress={withButtonSound(onPlayAgain)}
                accessibilityRole="button"
                accessibilityLabel={t("puzzle.result.playAgain")}
                hitSlop={spacing.md}
                style={({ pressed }) => [styles.again, pressed && styles.againPressed]}
              >
                <SymbolView name={{ ios: "arrow.counterclockwise", android: "replay" }} size={18} weight="bold" tintColor={colors.accent} />
                <AppText style={styles.againText} maxFontSizeMultiplier={MAX_FONT_SCALE}>
                  {t("puzzle.result.playAgain")}
                </AppText>
              </Pressable>
            )}
          </View>
        </View>
      </View>
    </Animated.View>
  );
}

/** The painting as large as the stage lets it be, and its height with the frame. */
function paintingSize(section: JourneySection, maxWidth: number, room: number) {
  const { painting } = section;
  const aspect = painting.width > 0 && painting.height > 0 ? painting.width / painting.height : section.grid_cols / section.grid_rows;
  const frame = 2 * PAINTING_FRAME + FRAME_EDGE;
  const height = Math.max(0, Math.min((maxWidth - 2 * PAINTING_FRAME) / aspect, room - frame));
  return { width: Math.round(height * aspect), height: Math.round(height), outerHeight: Math.round(height) + frame };
}

// Three sizes on this screen: the heading and the number, the title (and Continue), the rest.
const styles = StyleSheet.create({
  screen: { position: "absolute", top: 0, right: 0, bottom: 0, left: 0, zIndex: 10, alignItems: "center", backgroundColor: colors.background },
  content: { flex: 1, gap: spacing.lg },
  heading: { fontFamily: playFonts.heading, fontSize: 34, lineHeight: 42, color: colors.text, textAlign: "center" },
  stage: { flex: 1, alignItems: "center" },
  painting: {
    position: "absolute",
    padding: PAINTING_FRAME,
    borderRadius: 8,
    backgroundColor: darkMapColors.frame,
    borderBottomWidth: FRAME_EDGE,
    borderBottomColor: darkMapColors.frameShade,
  },
  // Behind the tiles: made small, hairlines show between them.
  canvas: { backgroundColor: "#1B1712" },
  // The middle of what the small painting leaves.
  tube: { position: "absolute", left: 0, right: 0, bottom: 0, alignItems: "center", justifyContent: "center" },
  net: { fontFamily: playFonts.heading, fontSize: 34, lineHeight: 42, color: colors.text, textAlign: "center", fontVariant: ["tabular-nums"] },
  bonusPlace: { position: "absolute", height: BONUS_HEIGHT },
  bonus: { height: BONUS_HEIGHT, justifyContent: "center", paddingHorizontal: spacing.md, borderRadius: BONUS_HEIGHT / 2, backgroundColor: colors.violet },
  bonusText: { fontFamily: playFonts.bodyBold, fontSize: 16, lineHeight: 20, color: colors.text },
  words: { alignItems: "center", gap: 2 },
  title: { fontFamily: playFonts.heading, fontSize: 24, lineHeight: 30, color: colors.text, textAlign: "center" },
  line: { fontFamily: playFonts.bodyBold, fontSize: 16, lineHeight: 22, color: colors.accent, textAlign: "center" },
  facts: { color: colors.textMuted },
  buttons: { gap: spacing.md },
  againRow: { minHeight: 28, alignItems: "center", justifyContent: "center" },
  again: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  againPressed: { opacity: 0.6 },
  againText: { fontFamily: playFonts.bodyBold, fontSize: 16, lineHeight: 22, color: colors.accent },
});
