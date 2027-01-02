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
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withSequence,
  withTiming,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import type { JourneySection, SaveAttemptResult } from "@/api/types";
import { AppText } from "@/components/app-text";
import { HeadingGlyphs } from "@/components/heading-glyphs";
import { ProgressLine } from "@/features/map/progress-line";
import { TileMosaic } from "@/features/map/tile-mosaic";
import { MasterpieceSeal, SEAL_WIDTH } from "@/features/puzzle/masterpiece-seal";
import { PuzzleButton } from "@/features/puzzle/puzzle-ui";
import { formatNet, formatSolveTime, pieceProgress, quietSolve, resultView, solveMarks } from "@/features/puzzle/result-notes";
import { fillPlan, RESULT_TIMING } from "@/features/puzzle/result-timing";
import { MARKS_HEIGHT, QuietMarksView, SolveMarksView } from "@/features/puzzle/solve-marks";
import { CountText, NEXT_HEIGHT, NextMark, TotalMark } from "@/features/puzzle/tube-marks";
import { useSoundEnabled } from "@/features/settings/sound-setting";
import { withButtonSound } from "@/features/sound/button-sound";
import { EDGE, PaintTube } from "@/features/titles/paint-tube";
import { tubeShape } from "@/features/titles/tube-path";
import { ROAD_ROWS, TitleRoad } from "@/features/titles/title-road";
import { type BrushRules, fillLegs, placeAt, placeOfLevel } from "@/features/titles/title-rules";
import { useTitleText } from "@/features/titles/use-title-text";
import { colors, darkMapColors, playFonts, spacing } from "@/theme";

// The result screen (specs/035-title-bar): over the whole puzzle screen once the attempt is saved (and the
// board's celebration is over). One thing at a time: the painting, large, its new tile opening and lighting up,
// how much of it is open filling under it (specs/041-result-polish); it is lifted
// away and the paint tube takes its place, the number counting in its bowl while the paint and the line with
// the player's brushes rise or sink; then the title and three thin bars, what was done fully and what was not.
// All three full is a masterpiece: a seal, and the tube's frame in gold. When a level within the title was passed the
// tube then draws back and the whole road of the titles shows, the player's mark climbing (a new title has its
// celebration next instead); a tap on the tube always opens and closes it. A tap before the end jumps to it. The clock is
// in result-timing.ts. No confetti here: that is for a new title (title-celebration.tsx).
// The player's first solve (specs/037-first-open) is only its piece: the painting stays, no tube comes.

const REWARD = require("../../../assets/audio/combo_x3.wav");

/** The content's width on a wide screen. */
const MAX_CONTENT = 460;
/** The painting's cream frame. */
const PAINTING_FRAME = 8;
const FRAME_EDGE = 5;
/** Under the painting: how much of it is open, and the gap between them. */
const PROGRESS_HEIGHT = 30;
const PROGRESS_GAP = spacing.lg;
/** The bar is as wide as the painting, a narrow one's a little wider. */
const MIN_PROGRESS = 220;
/** How far up the painting goes as it is lifted away. */
const LIFT = 70;
const MAX_TUBE = 320;
const MIN_TUBE = 130;
const CHIP_HEIGHT = 28;
const MAX_ROAD_ROW = 40;
/** How much larger the road begins: the view draws back to all of it. */
const ROAD_ZOOM = 1.3;
// The heights are fixed so everything fits an iPhone SE, so the text may only grow so much.
const MAX_FONT_SCALE = 1.2;

type PuzzleResultProps = {
  visible: boolean;
  result: SaveAttemptResult | null;
  /** The attempt's accuracy (0–100) as the app counts it; the server's figure wins when it sends one. */
  accuracy: number;
  /** The hints taken and the wrong moves made in this attempt. */
  hints: number;
  mistakes: number;
  /** The puzzle's section from the journey, for the painting; null when it is not known. */
  section: JourneySection | null;
  /** The titles' rules, from the journey; without them (an older server) there is no tube. */
  rules: BrushRules | undefined;
  /** The brush total the app knows, for a result that carries none (offline). */
  coins: number;
  /** The player's first solve: "Your first piece!" under the painting, and one button. */
  firstPiece: boolean;
  /** A tile image failed to load (most likely an expired signed URL): ask for fresh URLs. */
  onUrlExpired: () => void;
  onContinue: () => void;
  /** The same puzzle again, from the start (nothing to win or lose: the server counts only the first time). */
  onPlayAgain: () => void;
};

/**
 * The full screen after a solve, over the puzzle screen. Only Continue, Play again or
 * Android back (handled by the puzzle screen) take it away; they work from the first moment.
 */
export function PuzzleResult({ visible, result, ...rest }: PuzzleResultProps) {
  if (!visible || !result) return null;
  return <Result result={result} {...rest} />;
}

function Result({ result, accuracy, hints, mistakes, section, rules: titleRules, coins, firstPiece, onUrlExpired, onContinue, onPlayAgain }: Omit<PuzzleResultProps, "visible" | "result"> & { result: SaveAttemptResult }) {
  const { t } = useTranslation();
  const titleText = useTitleText();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const still = useReducedMotion();
  const soundOn = useSoundEnabled();
  const reward = useAudioPlayer(REWARD);

  const rules = firstPiece ? undefined : titleRules;
  const view = resultView(result);
  const pending = result.pending === true;
  const solve = useMemo(() => solveMarks(result), [result]);
  const quiet = useMemo(() => (solve ? null : quietSolve(result, accuracy)), [solve, result, accuracy]);
  const masterpiece = solve?.masterpiece === true;
  const before = result.balance?.before ?? coins;
  const after = result.balance?.after ?? coins;
  const legs = useMemo(() => (rules ? fillLegs(before, after, rules) : null), [before, after, rules]);
  const plan = useMemo(() => fillPlan(legs ?? []), [legs]);

  // The stage: what the heading above and the words and buttons below leave. Nothing starts before it is known.
  const [room, setRoom] = useState(0);
  const contentWidth = Math.min(width - 2 * spacing.xl, MAX_CONTENT);
  /** Only a tile that opened is shown; else the screen starts with the tube. */
  const tileIndex = section !== null && section.status !== "locked" ? result.revealed_tile_index : null;
  // The first piece stands alone: nothing under it.
  const below = firstPiece ? 0 : PROGRESS_GAP + PROGRESS_HEIGHT;
  const painting = section !== null && tileIndex !== null ? paintingSize(section, contentWidth, room - below) : null;
  const first = painting !== null;
  // The next level's name, then the tube, in the middle of the stage.
  const tubeHeight = Math.round(Math.max(MIN_TUBE, Math.min(MAX_TUBE, room - NEXT_HEIGHT - EDGE)));
  const shape = useMemo(() => tubeShape(tubeHeight), [tubeHeight]);
  const tubeX = contentWidth / 2;
  const tubeY = Math.max(0, (room - NEXT_HEIGHT - tubeHeight - EDGE) / 2) + NEXT_HEIGHT;

  const roadRow = Math.min(MAX_ROAD_ROW, Math.floor(room / ROAD_ROWS));

  const ready = room > 0;
  // The progress fills as the cloth lifts, which waits for the tile's picture; with Reduce Motion it is full at once.
  const pictured = section !== null && (section.guessed_correctly || section.tiles.some((tile) => tile.tile_index === tileIndex && tile.url));
  const [counted, setCounted] = useState(still);
  useEffect(() => {
    if (!ready || counted) return;
    const timer = setTimeout(() => setCounted(true), pictured ? RESULT_TIMING.progressAtMs : RESULT_TIMING.tileWaitMs);
    return () => clearTimeout(timer);
  }, [ready, counted, pictured]);
  const pieces = section !== null && tileIndex !== null ? pieceProgress(section, tileIndex) : null;

  const [done, setDone] = useState(false);
  /** The painting has left the stage. */
  const [gone, setGone] = useState(false);
  const leave = useSharedValue(0);
  const tube = useSharedValue(0);
  const fill = useSharedValue(0);
  const shine = useSharedValue(0);
  const stir = useSharedValue(0);
  const gold = useSharedValue(0);
  const total = useSharedValue(before);
  const counter = useSharedValue(0);
  const words = useSharedValue(0);
  const marks = useSharedValue(0);
  const seal = useSharedValue(0);

  // The road of the titles: by itself once, when this result passed a level within the title. A new title has
  // its celebration after this screen.
  const place = useMemo(() => (rules ? placeAt(after, rules) : null), [after, rules]);
  const from = rules ? placeAt(before, rules) : null;
  const fromLevel = from?.level ?? 0;
  const passedLevel = !pending && place !== null && place.level > fromLevel;
  const showsRoad = passedLevel && place.title === from?.title;
  const [road, setRoad] = useState<"unseen" | "open" | "closed">("unseen");
  const roadOpen = road === "open";
  const roadIn = useSharedValue(0);
  const climb = useSharedValue(passedLevel ? 0 : 1);
  const openRoad = () => {
    setRoad("open");
    if (still) {
      roadIn.value = 1;
      climb.value = 1;
      return;
    }
    const T = RESULT_TIMING;
    roadIn.value = withTiming(1, { duration: T.roadMs, easing: Easing.inOut(Easing.cubic) });
    if (road === "unseen" && passedLevel) {
      climb.value = withDelay(T.roadMs + T.climbWaitMs, withTiming(1, { duration: T.climbMs, easing: Easing.inOut(Easing.cubic) }));
    }
  };
  const [pressed, setPressed] = useState(false);
  const toggleRoad = () => {
    if (!roadOpen) {
      openRoad();
      return;
    }
    setRoad("closed");
    climb.value = 1;
    roadIn.value = still ? 0 : withTiming(0, { duration: RESULT_TIMING.roadMs, easing: Easing.inOut(Easing.cubic) });
  };

  const net = view.net ?? 0;

  // What is earned always sounds and feels the same, once: brushes, or the first piece.
  const rewarded = useRef(false);
  const giveReward = () => {
    if (rewarded.current || (net <= 0 && !firstPiece)) return;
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

  const stampFelt = () => void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => undefined);
  const running = useRef<ReturnType<typeof setTimeout>[]>([]);

  const last = legs?.[legs.length - 1]?.to ?? 0;
  const finish = () => {
    // What was still to come (the reward's sound, the stamp) is here now.
    running.current.forEach(clearTimeout);
    for (const value of [leave, tube, fill, shine, stir, gold, total, counter, words, marks, seal]) cancelAnimation(value);
    leave.value = firstPiece ? 0 : 1;
    tube.value = 1;
    fill.value = last;
    shine.value = 0;
    stir.value = withTiming(0, { duration: 300 });
    gold.value = masterpiece ? 1 : 0;
    total.value = after;
    counter.value = net;
    words.value = 1;
    marks.value = 3;
    seal.value = masterpiece ? 1 : 0;
    giveReward();
    setGone(!firstPiece);
    setDone(true);
  };

  useEffect(() => {
    if (!ready) return;
    const T = RESULT_TIMING;
    const leaveAt = first ? T.paintingMs : 0;
    if (still) {
      // The painting has its moment, then everything stands as it ends.
      if (!first) {
        finish();
        return;
      }
      const timer = setTimeout(finish, firstPiece ? T.firstPieceMs : leaveAt);
      return () => clearTimeout(timer);
    }
    if (firstPiece) {
      const wordsAt = first ? T.clothHoldMs + T.clothLiftMs : 0;
      words.value = withDelay(wordsAt, withTiming(1, { duration: T.wordsMs }));
      const timers = [setTimeout(giveReward, first ? T.clothHoldMs : 0), setTimeout(() => setDone(true), wordsAt + T.wordsMs)];
      running.current = timers;
      return () => timers.forEach(clearTimeout);
    }
    const ease = Easing.inOut(Easing.cubic);
    const fillAt = leaveAt + T.leaveMs;
    if (first) leave.value = withDelay(leaveAt, withTiming(1, { duration: T.leaveMs, easing: Easing.in(Easing.cubic) }));
    // Once the painting is out of its way.
    const tubeMs = first ? T.leaveMs / 2 : T.leaveMs;
    tube.value = withDelay(fillAt - tubeMs, withTiming(1, { duration: tubeMs, easing: Easing.out(Easing.cubic) }));

    fill.value = legs?.[0]?.from ?? 0;
    const { moves, totalMs } = plan;
    if (moves.length > 0 && legs && rules) {
      const at = moves.map((move) => {
        const level = placeOfLevel(legs[move.leg]!.level, rules);
        return level.from + (level.to - level.from) * move.at;
      });
      fill.value = withDelay(fillAt, withSequence(...moves.map((move) => withTiming(move.to, { duration: move.ms, easing: ease }))));
      total.value = withDelay(fillAt, withSequence(...moves.map((move, i) => withTiming(at[i]!, { duration: move.ms, easing: ease }))));
      shine.value = withDelay(fillAt, withSequence(...moves.map((move) => withTiming(move.kind === "shine" ? 1 : 0, { duration: move.ms }))));
    }
    stir.value = withDelay(fillAt, withSequence(withTiming(1, { duration: 300 }), withDelay(Math.max(0, totalMs - 600), withTiming(0, { duration: 700 }))));
    counter.value = withDelay(fillAt, withTiming(net, { duration: totalMs, easing: Easing.out(Easing.cubic) }));

    const wordsAt = fillAt + totalMs;
    words.value = withDelay(wordsAt, withTiming(1, { duration: T.wordsMs }));
    const marksAt = wordsAt + T.wordsMs;
    const sealAt = marksAt + 3 * T.markMs;
    marks.value = withDelay(marksAt, withTiming(3, { duration: 3 * T.markMs, easing: Easing.linear }));
    const timers = [setTimeout(giveReward, fillAt), setTimeout(() => setGone(true), fillAt)];
    if (masterpiece) {
      seal.value = withDelay(sealAt, withTiming(1, { duration: T.sealMs, easing: Easing.in(Easing.cubic) }));
      gold.value = withDelay(sealAt + T.sealMs, withTiming(1, { duration: 300 }));
      timers.push(setTimeout(stampFelt, sealAt + T.sealMs));
    }
    timers.push(setTimeout(() => setDone(true), sealAt + (masterpiece ? T.sealMs + 300 : 0)));
    running.current = timers;
    return () => timers.forEach(clearTimeout);
    // Once per showing, as soon as the stage is laid out.
  }, [ready]);

  const unseen = road === "unseen";
  useEffect(() => {
    if (!done || !showsRoad || !unseen) return;
    const timer = setTimeout(openRoad, RESULT_TIMING.roadHoldMs);
    return () => clearTimeout(timer);
    // Once, unless the player opened it first.
  }, [done, showsRoad, unseen]);
  // The mark arrives: a light touch, no sound (the reward had its own).
  useEffect(() => {
    if (still || !roadOpen || !passedLevel || climb.value === 1) return;
    const T = RESULT_TIMING;
    const timer = setTimeout(() => void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined), T.roadMs + T.climbWaitMs + T.climbMs);
    return () => clearTimeout(timer);
  }, [still, roadOpen, passedLevel, climb]);

  const paintingStyle = useAnimatedStyle(() => ({
    opacity: 1 - leave.value,
    transform: [{ translateY: -LIFT * leave.value }, { scale: 1 - 0.08 * leave.value }],
  }));
  const tubeStyle = useAnimatedStyle(() => ({ opacity: tube.value, transform: [{ scale: 0.85 + 0.15 * tube.value }] }));
  const besideStyle = useAnimatedStyle(() => ({ opacity: tube.value }));
  // The tube and all beside it draw back as one; the road comes in larger and settles.
  const tubeSideStyle = useAnimatedStyle(() => ({ opacity: Math.max(0, 1 - 2 * roadIn.value), transform: [{ scale: 1 - 0.5 * roadIn.value }] }));
  const roadStyle = useAnimatedStyle(() => ({
    opacity: Math.max(0, 2 * roadIn.value - 1),
    transform: [{ scale: ROAD_ZOOM - (ROAD_ZOOM - 1) * roadIn.value }],
  }));
  const bonusStyle = useAnimatedStyle(() => ({ opacity: words.value }));
  const wordsStyle = useAnimatedStyle(() => ({ opacity: words.value }));

  const title = place ? titleText.full(place) : null;
  const toNext = place && rules ? titleText.next(after, place, rules) : null;
  const time = formatSolveTime(result.duration_ms / 1000);
  const timeText = "minutes" in time ? `${time.minutes}:${String(time.seconds).padStart(2, "0")}` : t("puzzle.result.seconds", { count: time.seconds });
  const shownAccuracy = Math.round(result.coins.breakdown?.accuracy ?? accuracy);
  const facts = t("puzzle.result.timeAccuracy", { time: timeText, accuracy: shownAccuracy });
  // Beside the number: a wheel's x2 (specs/036-bonus-games), a painting's bonus.
  const chips = [view.multiplier > 1 ? t("bonus.times", { n: view.multiplier }) : null, view.bonus ? t("puzzle.result.bonus") : null].filter((chip) => chip !== null);
  const chipsHeight = chips.length * CHIP_HEIGHT + (chips.length - 1) * spacing.xs;
  const spoken = [
    view.net === null ? null : t("puzzle.result.netA11y", { count: Math.abs(view.net), net: formatNet(view.net) }),
    ...chips,
    pending ? t("offline.pending") : null,
    t("titles.from", { count: after }),
    toNext,
  ]
    .filter(Boolean)
    .join(", ");

  return (
    <Animated.View entering={FadeIn.duration(250)} style={styles.screen} accessibilityViewIsModal>
      <Pressable style={StyleSheet.absoluteFill} onPress={done ? undefined : finish} accessible={false} />
      <View
        pointerEvents="box-none"
        style={[styles.content, { width: contentWidth, paddingTop: insets.top + spacing.lg, paddingBottom: insets.bottom + spacing.lg }]}
      >
        <AppText style={styles.heading} accessibilityRole="header" numberOfLines={1} adjustsFontSizeToFit maxFontSizeMultiplier={MAX_FONT_SCALE}>
          <HeadingGlyphs>{firstPiece ? t("puzzle.first.title") : t(`puzzle.result.headings.${view.heading}`)}</HeadingGlyphs>
        </AppText>

        <View pointerEvents={done ? "box-none" : "none"} style={styles.stage} onLayout={(event) => setRoom(Math.round(event.nativeEvent.layout.height))}>
          {ready && painting && section && !gone ? (
            <Animated.View
              style={[styles.piece, { top: (room - painting.outerHeight - below) / 2 }, paintingStyle]}
            >
              <View style={styles.painting} accessible accessibilityRole="image" accessibilityLabel={t("puzzle.result.painting")}>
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
                    // Reduce Motion: the tile is simply open.
                    liftTileIndex={section.guessed_correctly || still ? null : tileIndex}
                    liftHoldMs={RESULT_TIMING.clothHoldMs}
                    liftMs={RESULT_TIMING.clothLiftMs}
                    glow={firstPiece || tileIndex === null ? null : { tileIndex, delayMs: RESULT_TIMING.glowAtMs, still }}
                  />
                </View>
              </View>
              {firstPiece || !pieces ? null : (
                <View style={[styles.progress, { width: Math.min(contentWidth, Math.max(MIN_PROGRESS, painting.outerWidth)) }]}>
                  <ProgressLine open={counted ? pieces.after : pieces.before} total={pieces.total} size="stage" />
                </View>
              )}
            </Animated.View>
          ) : null}
          {ready && legs && rules ? (
            <Animated.View style={[StyleSheet.absoluteFill, tubeSideStyle]} accessibilityElementsHidden={roadOpen} importantForAccessibility={roadOpen ? "no-hide-descendants" : "auto"}>
              <Animated.View style={[styles.next, { top: tubeY - NEXT_HEIGHT }, besideStyle]}>
                <NextMark total={total} rules={rules} pressed={pressed} />
              </Animated.View>
              <Animated.View style={[styles.tube, { top: tubeY }, tubeStyle]} accessible accessibilityLabel={spoken}>
                <PaintTube height={tubeHeight} fill={fill} shine={shine} stir={stir} gold={gold} still={still}>
                  {pending ? (
                    <SymbolView name={{ ios: "clock.fill", android: "schedule" }} size={30} tintColor={colors.text} />
                  ) : view.net !== null ? (
                    <CountText value={counter} format={formatNet} style={styles.net} fit />
                  ) : null}
                </PaintTube>
              </Animated.View>
              <Animated.View style={[StyleSheet.absoluteFill, besideStyle]}>
                <TotalMark shape={shape} fill={fill} total={total} x={tubeX} y={tubeY} />
              </Animated.View>
              {chips.length > 0 ? (
                <Animated.View
                  style={[styles.chips, { left: tubeX + shape.bowlRadius + spacing.sm, top: tubeY + shape.bowlY - chipsHeight / 2 + 6 }, bonusStyle]}
                >
                  {chips.map((chip) => (
                    <View key={chip} style={styles.chip}>
                      <AppText style={styles.chipText} numberOfLines={1} maxFontSizeMultiplier={MAX_FONT_SCALE}>
                        {chip}
                      </AppText>
                    </View>
                  ))}
                </Animated.View>
              ) : null}
              {masterpiece ? (
                <View style={[styles.seal, { left: tubeX - shape.innerWidth / 2 - SEAL_WIDTH - spacing.lg, top: tubeY + spacing.sm }]}>
                  <MasterpieceSeal progress={seal} />
                </View>
              ) : null}
            </Animated.View>
          ) : null}
          {ready && place && rules && !unseen ? (
            <Animated.View
              style={[styles.road, { top: (room - ROAD_ROWS * roadRow) / 2 }, roadStyle]}
              accessibilityElementsHidden={!roadOpen}
              importantForAccessibility={roadOpen ? "auto" : "no-hide-descendants"}
            >
              <TitleRoad place={place} rules={rules} rowHeight={roadRow} climb={passedLevel ? { from: fromLevel, progress: climb } : undefined} />
            </Animated.View>
          ) : null}
          {done && place ? (
            <Pressable
              style={StyleSheet.absoluteFill}
              onPress={withButtonSound(toggleRoad)}
              onPressIn={() => setPressed(true)}
              onPressOut={() => setPressed(false)}
              accessibilityRole="button"
              accessibilityLabel={t(roadOpen ? "titles.hideRoad" : "titles.showRoad")}
            />
          ) : null}
        </View>

        <Animated.View pointerEvents="none" style={[styles.words, wordsStyle]}>
          {title ? (
            <AppText style={styles.title} numberOfLines={1} adjustsFontSizeToFit maxFontSizeMultiplier={MAX_FONT_SCALE}>
              <HeadingGlyphs>{title}</HeadingGlyphs>
            </AppText>
          ) : null}
          {firstPiece ? (
            <View style={styles.instead}>
              <AppText style={styles.message} maxFontSizeMultiplier={MAX_FONT_SCALE}>
                {t("puzzle.first.message")}
              </AppText>
            </View>
          ) : solve ? (
            <SolveMarksView solve={solve} progress={marks} hints={hints} mistakes={mistakes} time={timeText} />
          ) : quiet ? (
            <QuietMarksView quiet={quiet} progress={marks} time={timeText} />
          ) : (
            // Not known until the sync (or an older server): no bars, a line or two in their room.
            <View style={styles.instead}>
              {pending ? (
                <AppText style={styles.line} numberOfLines={2} adjustsFontSizeToFit maxFontSizeMultiplier={MAX_FONT_SCALE}>
                  {t("offline.resultPending")}
                </AppText>
              ) : null}
              <AppText style={[styles.line, styles.facts]} numberOfLines={1} maxFontSizeMultiplier={MAX_FONT_SCALE}>
                {facts}
              </AppText>
            </View>
          )}
        </Animated.View>

        <View pointerEvents="box-none" style={styles.buttons}>
          <PuzzleButton title={t("puzzle.result.continue")} onPress={onContinue} />
          {/* Offline the replay waits for the sync: its row stays, so nothing moves. */}
          <View style={styles.againRow}>
            {pending || firstPiece ? null : (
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

/** The painting as large as its room lets it be, and its size with the frame. */
function paintingSize(section: JourneySection, maxWidth: number, room: number) {
  const { painting } = section;
  const aspect = painting.width > 0 && painting.height > 0 ? painting.width / painting.height : section.grid_cols / section.grid_rows;
  const frame = 2 * PAINTING_FRAME + FRAME_EDGE;
  const height = Math.max(0, Math.min((maxWidth - 2 * PAINTING_FRAME) / aspect, room - frame));
  return { width: Math.round(height * aspect), height: Math.round(height), outerWidth: Math.round(height * aspect) + 2 * PAINTING_FRAME, outerHeight: Math.round(height) + frame };
}

// Three sizes on this screen: the heading and the number, the title (and Continue), the rest.
const styles = StyleSheet.create({
  screen: { position: "absolute", top: 0, right: 0, bottom: 0, left: 0, zIndex: 10, alignItems: "center", backgroundColor: colors.background },
  content: { flex: 1, gap: spacing.lg },
  heading: { fontFamily: playFonts.heading, fontSize: 34, lineHeight: 42, color: colors.text, textAlign: "center" },
  stage: { flex: 1, alignItems: "center" },
  piece: { position: "absolute", alignItems: "center" },
  progress: { height: PROGRESS_HEIGHT, marginTop: PROGRESS_GAP, justifyContent: "center" },
  painting: {
    padding: PAINTING_FRAME,
    borderRadius: 8,
    backgroundColor: darkMapColors.frame,
    borderBottomWidth: FRAME_EDGE,
    borderBottomColor: darkMapColors.frameShade,
  },
  canvas: { backgroundColor: "#1B1712" },
  next: { position: "absolute", left: 0, right: 0, height: NEXT_HEIGHT, alignItems: "center" },
  tube: { position: "absolute", left: 0, right: 0, alignItems: "center" },
  road: { position: "absolute", left: 0, right: 0 },
  seal: { position: "absolute" },
  net: { fontFamily: playFonts.heading, fontSize: 34, lineHeight: 42, color: colors.text, textAlign: "center", fontVariant: ["tabular-nums"] },
  chips: { position: "absolute", gap: spacing.xs, alignItems: "flex-start" },
  chip: { height: CHIP_HEIGHT, justifyContent: "center", paddingHorizontal: spacing.md, borderRadius: CHIP_HEIGHT / 2, backgroundColor: colors.violet },
  chipText: { fontFamily: playFonts.bodyBold, fontSize: 16, lineHeight: 20, color: colors.text },
  words: { alignItems: "center", gap: spacing.md },
  instead: { minHeight: MARKS_HEIGHT, alignItems: "center", gap: 2 },
  title: { fontFamily: playFonts.heading, fontSize: 24, lineHeight: 30, color: colors.text, textAlign: "center" },
  line: { fontFamily: playFonts.bodyBold, fontSize: 16, lineHeight: 22, color: colors.accent, textAlign: "center" },
  message: { fontFamily: playFonts.bodyBold, fontSize: 20, lineHeight: 26, color: colors.text, textAlign: "center" },
  facts: { color: colors.textMuted },
  buttons: { gap: spacing.md },
  againRow: { minHeight: 28, alignItems: "center", justifyContent: "center" },
  again: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  againPressed: { opacity: 0.6 },
  againText: { fontFamily: playFonts.bodyBold, fontSize: 16, lineHeight: 22, color: colors.accent },
});
