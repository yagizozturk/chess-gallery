import { useAudioPlayer } from "expo-audio";
import { Image, type ImageSource } from "expo-image";
import { SymbolView } from "expo-symbols";
import { type ReactNode, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from "react-native";
import Animated, { FadeIn, FadeInUp } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Defs, Ellipse, RadialGradient, Stop } from "react-native-svg";

import type { JourneySection, SaveAttemptResult } from "@/api/types";
import { AppText } from "@/components/app-text";
import { Confetti } from "@/components/confetti";
import { Trophy, TROPHY_ART, trophyBox } from "@/components/trophy";
import { TileMosaic } from "@/features/map/tile-mosaic";
import { aboveLevelBy, coinsNote, formatSolveTime } from "@/features/puzzle/result-notes";
import { PuzzleButton } from "@/features/puzzle/puzzle-ui";
import { useSoundEnabled } from "@/features/settings/sound-setting";
import { withButtonSound } from "@/features/sound/button-sound";
import { colors, darkMapColors, playFonts, puzzleColors, radius, spacing } from "@/theme";

// The result screen (specs/022-result-screen): over the whole puzzle screen once the solve is saved (and
// the board's celebration is over). The painting so far, the new tile's cloth lifting (the trophy turning
// when no tile opened), "Puzzle solved!", a word for a puzzle above the player's level (else perfect, or with a
// hint), the time, accuracy and brushes in three small boxes, the player's puzzle rating before and after in a
// wide one, Continue and Play again. It opens with a burst of confetti and the victory sound.

const STAR: ImageSource = require("../../../assets/level/level-star.png");
const BRUSH: ImageSource = require("../../../assets/icons/icon-art-pen.png");
const VICTORY = require("../../../assets/audio/bolum_zaferi.wav");

/** The content's width on a wide screen. */
const MAX_CONTENT = 460;
const MAX_TROPHY = 280;
const STAT_ICON = 38;
/** The icon over the number in the three small boxes. */
const SMALL_ICON = 30;
/** The confetti bursts as the screen has faded in. */
const CONFETTI_DELAY_MS = 150;
/** The painting's cream frame, as on the map's band. */
const PAINTING_FRAME = 5;
const MAX_PAINTING = 300;
/**
 * The painting (or trophy) takes the room the rest of the screen leaves, so everything fits on one
 * screen; below this much it keeps this much and the screen scrolls (a small phone, large text).
 */
const MIN_TOP = 120;
const COUNT_MS = 650;
// The boxes' heights are fixed, so their text may only grow so much.
const MAX_FONT_SCALE = 1.3;

/** A number that counts from 0 to `to` once its row appears. */
function CountUp({ to, delay, format }: { to: number; delay: number; format: (value: number) => string }) {
  const [value, setValue] = useState(0);

  useEffect(() => {
    let frame = 0;
    let startedAt = 0;
    const timeout = setTimeout(() => {
      const step = (now: number) => {
        if (!startedAt) startedAt = now;
        const progress = Math.min(1, (now - startedAt) / COUNT_MS);
        setValue(Math.round(to * (1 - Math.pow(1 - progress, 3))));
        if (progress < 1) frame = requestAnimationFrame(step);
      };
      frame = requestAnimationFrame(step);
    }, delay);
    return () => {
      clearTimeout(timeout);
      cancelAnimationFrame(frame);
    };
  }, [delay, to]);

  return <>{format(value)}</>;
}

const formatCoins = (value: number) => `+${value}`;
const formatPercent = (value: number) => `${value}%`;
const formatDelta = (value: number) => (value > 0 ? `+${value}` : value < 0 ? `−${Math.abs(value)}` : "±0");

type PaintingSoFarProps = {
  section: JourneySection;
  tileIndex: number;
  maxWidth: number;
  maxHeight: number;
  onUrlExpired: () => void;
};

/**
 * The painting as the player now has it, the tile this solve opened lifting its cloth. Until the
 * journey comes back with the tile's URL the tile stays covered; its cloth lifts once the URL is there.
 * A painting already guessed is shown whole (as on the map). No name: that waits for the guess.
 */
function PaintingSoFar({ section, tileIndex, maxWidth, maxHeight, onUrlExpired }: PaintingSoFarProps) {
  const { t } = useTranslation();
  const { painting } = section;
  const aspect = painting.width > 0 && painting.height > 0 ? painting.width / painting.height : section.grid_cols / section.grid_rows;
  let width = maxWidth - 2 * PAINTING_FRAME;
  let height = width / aspect;
  if (height > maxHeight) {
    height = maxHeight;
    width = height * aspect;
  }
  const revealed = section.guessed_correctly;

  return (
    <Animated.View
      entering={FadeIn.delay(100).duration(250)}
      style={styles.painting}
      accessible
      accessibilityRole="image"
      accessibilityLabel={t("puzzle.result.painting")}
    >
      <TileMosaic
        rows={section.grid_rows}
        cols={section.grid_cols}
        width={Math.round(width)}
        height={Math.round(height)}
        tiles={section.tiles}
        fullImageUrl={painting.full_image_url}
        revealed={revealed}
        onUrlExpired={onUrlExpired}
        liftTileIndex={revealed ? null : tileIndex}
      />
    </Animated.View>
  );
}

/** A stat the sync has not given yet: a small clock and "Pending". */
function PendingValue() {
  const { t } = useTranslation();
  return (
    <View style={styles.pending}>
      <SymbolView name={{ ios: "clock.fill", android: "schedule" }} size={16} tintColor={puzzleColors.meta} />
      <AppText style={styles.pendingText} numberOfLines={1} adjustsFontSizeToFit maxFontSizeMultiplier={MAX_FONT_SCALE}>
        {t("offline.pendingShort")}
      </AppText>
    </View>
  );
}

/** The soft violet light behind the painting, as behind the trophy of the mockup. */
function Glow({ width, height }: { width: number; height: number }) {
  return (
    // Centred on what it lights, whatever the size of the box around it.
    <Svg
      width={width}
      height={height}
      style={{ position: "absolute", left: "50%", top: "50%", marginLeft: -width / 2, marginTop: -height / 2 }}
      pointerEvents="none"
    >
      <Defs>
        <RadialGradient id="glow" cx="50%" cy="50%" rx="50%" ry="50%">
          <Stop offset="0" stopColor={puzzleColors.glow} stopOpacity={0.45} />
          <Stop offset="1" stopColor={puzzleColors.glow} stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Ellipse cx={width / 2} cy={height / 2} rx={width / 2} ry={height / 2} fill="url(#glow)" />
    </Svg>
  );
}

type StatProps = { label: string; color: string; icon: ReactNode; value: ReactNode; accessibilityLabel: string; delay: number };

/** The name on a box's coloured band. */
function StatBand({ label, color }: { label: string; color: string }) {
  return (
    <View style={[styles.statBand, { backgroundColor: color }]}>
      <AppText style={styles.statLabel} numberOfLines={1} adjustsFontSizeToFit maxFontSizeMultiplier={MAX_FONT_SCALE}>
        {label}
      </AppText>
    </View>
  );
}

/** One of the three small boxes: the name on a coloured band, the icon over the number. */
function Stat({ label, color, icon, value, accessibilityLabel, delay }: StatProps) {
  return (
    <Animated.View
      entering={FadeInUp.delay(delay).duration(300)}
      style={[styles.stat, { borderColor: color }]}
      accessible
      accessibilityLabel={accessibilityLabel}
    >
      <StatBand label={label} color={color} />
      <View style={styles.smallBody}>
        <View style={styles.smallIcon}>{icon}</View>
        <AppText style={styles.smallValue} numberOfLines={1} adjustsFontSizeToFit maxFontSizeMultiplier={MAX_FONT_SCALE}>
          {value}
        </AppText>
      </View>
    </Animated.View>
  );
}

type RatingStatProps = {
  result: SaveAttemptResult;
  pending: boolean;
  delay: number;
};

/**
 * The wide box under the three: "Your puzzle rating", from what it was to what it is ("1500 → 1478") and the
 * change, green up, red down. A replay leaves it as it was: the rating alone. Pending while offline.
 */
function RatingStat({ result, pending, delay }: RatingStatProps) {
  const { t } = useTranslation();
  const label = t("puzzle.result.rating");
  const before = result.rating_before === null ? null : Math.round(result.rating_before);
  const after = result.rating_after === null ? null : Math.round(result.rating_after);
  const changed = result.rated && result.rating_delta !== null && before !== null && after !== null;
  const delta = changed ? Math.round(result.rating_delta ?? 0) : 0;
  const now = after ?? before;
  const deltaColor = delta > 0 ? puzzleColors.correct : delta < 0 ? puzzleColors.wrong : colors.textMuted;

  let body: ReactNode;
  let spoken: string;
  if (pending) {
    body = <PendingValue />;
    spoken = t("offline.pending");
  } else if (changed) {
    body = (
      <>
        <AppText style={styles.ratingValue} numberOfLines={1} adjustsFontSizeToFit maxFontSizeMultiplier={MAX_FONT_SCALE}>
          {before}
          <AppText style={styles.ratingArrow}>{"  →  "}</AppText>
          <CountUpFrom from={before} to={after} delay={delay} />
        </AppText>
        <View style={[styles.deltaPill, { borderColor: deltaColor }]}>
          <AppText style={[styles.deltaText, { color: deltaColor }]} numberOfLines={1} maxFontSizeMultiplier={MAX_FONT_SCALE}>
            {formatDelta(delta)}
          </AppText>
        </View>
      </>
    );
    spoken = t("puzzle.result.ratingA11y", { before, after, delta: formatDelta(delta) });
  } else {
    body = (
      <AppText style={styles.ratingValue} numberOfLines={1} maxFontSizeMultiplier={MAX_FONT_SCALE}>
        {now ?? "—"}
      </AppText>
    );
    spoken = now === null ? t("puzzle.result.ratingUnrated") : String(now);
  }

  return (
    <Animated.View
      entering={FadeInUp.delay(delay).duration(300)}
      style={[styles.stat, styles.wide, { borderColor: puzzleColors.statRating }]}
      accessible
      accessibilityLabel={`${label}, ${spoken}`}
    >
      <StatBand label={label} color={puzzleColors.statRating} />
      <View style={styles.statBody}>
        <View style={styles.statIcon}>
          <Image source={STAR} style={styles.statImage} contentFit="contain" />
        </View>
        {body}
      </View>
    </Animated.View>
  );
}

/** A number that runs from `from` to `to` once its box appears. */
function CountUpFrom({ from, to, delay }: { from: number; to: number; delay: number }) {
  return <CountUp to={to - from} delay={delay} format={(value) => String(from + value)} />;
}

/** "Above your level!" between two laurels, and by how much. */
function Kudos({ by }: { by: number }) {
  const { t } = useTranslation();
  return (
    <View style={styles.kudos}>
      <View style={styles.how}>
        <SymbolView name={{ ios: "laurel.leading", android: "military_tech" }} size={30} tintColor={puzzleColors.kudos} />
        <AppText style={styles.howText} maxFontSizeMultiplier={MAX_FONT_SCALE}>
          {t("puzzle.result.aboveLevel")}
        </AppText>
        <SymbolView name={{ ios: "laurel.trailing", android: "military_tech" }} size={30} tintColor={puzzleColors.kudos} />
      </View>
      <AppText style={styles.kudosNote} maxFontSizeMultiplier={MAX_FONT_SCALE}>
        {t("puzzle.result.aboveLevelBy", { points: by })}
      </AppText>
    </View>
  );
}

/** "Perfect!" between two sparkles, or "With a little help" by a bulb. */
function How({ helped }: { helped: boolean }) {
  const { t } = useTranslation();
  const icon = helped ? (
    <SymbolView name={{ ios: "lightbulb.max.fill", android: "lightbulb" }} size={26} tintColor={puzzleColors.kudos} />
  ) : (
    <SymbolView name={{ ios: "sparkles", android: "auto_awesome" }} size={24} tintColor={puzzleColors.kudos} />
  );
  return (
    <View style={styles.how}>
      {icon}
      <AppText style={styles.howText} maxFontSizeMultiplier={MAX_FONT_SCALE}>
        {t(helped ? "puzzle.result.helped" : "puzzle.result.perfect")}
      </AppText>
      {helped ? null : icon}
    </View>
  );
}

type PuzzleResultProps = {
  visible: boolean;
  result: SaveAttemptResult | null;
  /** A hint was taken: "With a little help" instead of "Perfect!". */
  helped: boolean;
  /** The solve's accuracy (0–100) as the app counts it; the server's figure wins when the brushes carry one. */
  accuracy: number;
  /** The puzzle's rating, for "Above your level!"; null when it is not known. */
  puzzleRating: number | null;
  /** The puzzle's section from the journey, for the painting; null when it is not known. */
  section: JourneySection | null;
  /** A tile image failed to load (most likely an expired signed URL): ask for fresh URLs. */
  onUrlExpired: () => void;
  onContinue: () => void;
  /** The same puzzle again, from the start (unrated, no brushes: the server counts only the first solve). */
  onPlayAgain: () => void;
};

/**
 * The full screen after a solve, over the puzzle screen (its last child). Only Continue, Play again or
 * Android back (handled by the puzzle screen) take it away.
 */
export function PuzzleResult({ visible, result, helped, accuracy, puzzleRating, section, onUrlExpired, onContinue, onPlayAgain }: PuzzleResultProps) {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  // The height left for the painting or trophy, once laid out; until then they wait.
  const [room, setRoom] = useState(0);
  const soundOn = useSoundEnabled();
  const victory = useAudioPlayer(VICTORY);
  const shown = visible && result !== null;

  // The victory sound, once each time the screen opens.
  useEffect(() => {
    if (!shown || !soundOn) return;
    try {
      victory
        .seekTo(0)
        .then(() => victory.play())
        .catch(() => undefined);
    } catch {
      // A missed sound is fine, a crash is not.
    }
    // Once per showing, not again when the sound switch changes.
  }, [shown]);

  if (!visible || !result) return null;

  const contentWidth = Math.min(width - 2 * spacing.xl, MAX_CONTENT);
  const trophy = Math.round(Math.min(MAX_TROPHY, contentWidth * 0.65, room / TROPHY_ART));
  // The canvas: the room less a little air and the cream frame (its sides and thicker bottom).
  const paintingHeight = Math.round(Math.min(MAX_PAINTING, room - 2 * spacing.sm - 2 * PAINTING_FRAME - 4));
  const tileIndex = result.revealed_tile_index;
  const showPainting = section !== null && section.status !== "locked" && tileIndex !== null;
  const above = aboveLevelBy(result, puzzleRating);

  const seconds = result.duration_ms / 1000;
  const formatTime = (value: number) => {
    const time = formatSolveTime(value);
    return "minutes" in time ? `${time.minutes}:${String(time.seconds).padStart(2, "0")}` : t("puzzle.result.seconds", { count: time.seconds });
  };
  const shownAccuracy = Math.round(result.coins.breakdown?.accuracy ?? accuracy);
  const rated = result.rated && result.rating_delta !== null;

  // Solved offline (specs/030-offline-play): brushes and rating come with the sync, and the replay waits for it.
  const pending = result.pending === true;
  const note = pending ? null : coinsNote(result);
  const notes = pending
    ? t("offline.resultPending")
    : [(result.coins.multiplier ?? 1) > 1 ? t("bonus.boosted", { n: result.coins.multiplier }) : null, note ? t(`puzzle.result.${note}`) : null, rated ? null : t("puzzle.result.ratingUnrated")].filter(Boolean).join(" ");

  return (
    <Animated.View entering={FadeIn.duration(250)} style={styles.screen} accessibilityViewIsModal>
      <ScrollView
        bounces={false}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.scroll, { paddingTop: insets.top + spacing.lg, paddingBottom: insets.bottom + spacing.lg }]}
      >
        <View style={styles.top} onLayout={(event) => setRoom(Math.round(event.nativeEvent.layout.height))}>
          {room === 0 ? null : (
            <Glow width={Math.min(width, contentWidth * 1.3)} height={Math.min(room * 1.4, showPainting ? paintingHeight * 1.5 : trophyBox(trophy) * 1.8)} />
          )}
          {room === 0 ? null : showPainting ? (
            <PaintingSoFar
              section={section}
              tileIndex={tileIndex}
              maxWidth={contentWidth}
              maxHeight={paintingHeight}
              onUrlExpired={onUrlExpired}
            />
          ) : (
            <Trophy size={trophy} entering={FadeIn.delay(100).duration(250)} />
          )}
        </View>

        <View style={[styles.content, { width: contentWidth }]}>
          <Animated.View entering={FadeInUp.delay(200).duration(300)} style={styles.heading}>
            <AppText style={styles.title} accessibilityRole="header" numberOfLines={1} adjustsFontSizeToFit maxFontSizeMultiplier={MAX_FONT_SCALE}>
              {t("puzzle.result.title")}
            </AppText>
            {above !== null ? <Kudos by={above} /> : <How helped={helped} />}
          </Animated.View>

          <View style={styles.grid}>
            <View style={styles.gridRow}>
              <Stat
                delay={350}
                label={t("puzzle.result.time")}
                color={puzzleColors.statTime}
                icon={<SymbolView name={{ ios: "stopwatch.fill", android: "timer" }} size={SMALL_ICON - 2} tintColor={puzzleColors.statTime} />}
                value={<CountUp to={Math.round(seconds)} delay={350} format={formatTime} />}
                accessibilityLabel={`${t("puzzle.result.time")}, ${formatTime(seconds)}`}
              />
              <Stat
                delay={450}
                label={t("puzzle.result.accuracy")}
                color={puzzleColors.statAccuracy}
                icon={<SymbolView name={{ ios: "scope", android: "track_changes" }} size={SMALL_ICON - 2} weight="bold" tintColor={puzzleColors.statAccuracy} />}
                value={<CountUp to={shownAccuracy} delay={450} format={formatPercent} />}
                accessibilityLabel={`${t("puzzle.result.accuracy")}, ${shownAccuracy}%`}
              />
              <Stat
                delay={550}
                label={t("puzzle.result.coins")}
                color={puzzleColors.statBrushes}
                icon={<Image source={BRUSH} style={styles.smallImage} contentFit="contain" />}
                value={pending ? <PendingValue /> : <CountUp to={result.coins.total} delay={550} format={formatCoins} />}
                accessibilityLabel={`${t("puzzle.result.coins")}, ${pending ? t("offline.pending") : formatCoins(result.coins.total)}`}
              />
            </View>
            <RatingStat result={result} pending={pending} delay={650} />
          </View>

          {notes ? (
            <Animated.View entering={FadeIn.delay(750).duration(300)}>
              <AppText style={styles.notes} maxFontSizeMultiplier={MAX_FONT_SCALE}>
                {notes}
              </AppText>
            </Animated.View>
          ) : null}

          <Animated.View entering={FadeInUp.delay(800).duration(300)} style={styles.buttons}>
            <PuzzleButton title={t("puzzle.result.continue")} onPress={onContinue} />
            {pending ? null : (
              <Pressable
                onPress={withButtonSound(onPlayAgain)}
                accessibilityRole="button"
                accessibilityLabel={t("puzzle.result.playAgain")}
                hitSlop={spacing.md}
                style={({ pressed }) => [styles.again, pressed && styles.againPressed]}
              >
                <SymbolView name={{ ios: "arrow.counterclockwise", android: "replay" }} size={22} weight="bold" tintColor={colors.accent} />
                <AppText style={styles.againText} maxFontSizeMultiplier={MAX_FONT_SCALE}>
                  {t("puzzle.result.playAgain")}
                </AppText>
              </Pressable>
            )}
          </Animated.View>
        </View>
      </ScrollView>
      {/* One burst from the painting (or trophy) as the screen opens. */}
      <Confetti x={width / 2} y={insets.top + spacing.lg + Math.max(room, MIN_TOP) / 2} delay={CONFETTI_DELAY_MS} />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  pending: { flexDirection: "row", alignItems: "center", gap: 4 },
  pendingText: { fontFamily: playFonts.bodyBold, fontSize: 18, lineHeight: 24, color: puzzleColors.meta },
  screen: { position: "absolute", top: 0, right: 0, bottom: 0, left: 0, zIndex: 10, backgroundColor: colors.background },
  scroll: { flexGrow: 1, alignItems: "center", paddingHorizontal: spacing.xl, gap: spacing.lg },
  // Grows into the room the content below leaves (onLayout sizes the painting to it), never under MIN_TOP.
  top: { flexGrow: 1, flexBasis: MIN_TOP, minHeight: MIN_TOP, alignSelf: "stretch", alignItems: "center", justifyContent: "center" },
  painting: {
    padding: PAINTING_FRAME,
    borderRadius: 8,
    backgroundColor: darkMapColors.frame,
    borderBottomWidth: 4,
    borderBottomColor: darkMapColors.frameShade,
  },
  content: { alignItems: "center", gap: spacing.lg },
  heading: { alignItems: "center", gap: spacing.xs, alignSelf: "stretch" },
  title: { fontFamily: playFonts.heading, fontSize: 40, lineHeight: 48, color: colors.text, textAlign: "center" },
  how: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  howText: { fontFamily: playFonts.heading, fontSize: 24, lineHeight: 30, color: puzzleColors.kudos, flexShrink: 1, textAlign: "center" },
  kudos: { alignItems: "center", gap: spacing.xs },
  kudosNote: { fontFamily: playFonts.bodyBold, fontSize: 17, lineHeight: 22, color: colors.accent, textAlign: "center" },
  grid: { alignSelf: "stretch", gap: spacing.md },
  gridRow: { flexDirection: "row", gap: spacing.md },
  stat: { flex: 1, borderWidth: 3, borderRadius: radius.lg + 2, overflow: "hidden", backgroundColor: puzzleColors.statFace },
  statBand: { alignItems: "center", paddingVertical: 5 },
  statLabel: { fontFamily: playFonts.heading, fontSize: 16, lineHeight: 20, letterSpacing: 0.8, color: puzzleColors.statLabel, textTransform: "uppercase" },
  statBody: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: spacing.sm, paddingHorizontal: spacing.md, minHeight: 72 },
  statIcon: { width: STAT_ICON, height: STAT_ICON, alignItems: "center", justifyContent: "center" },
  statImage: { width: STAT_ICON, height: STAT_ICON },
  smallBody: { alignItems: "center", justifyContent: "center", gap: 2, paddingHorizontal: spacing.xs, paddingVertical: spacing.sm },
  smallIcon: { width: SMALL_ICON, height: SMALL_ICON, alignItems: "center", justifyContent: "center" },
  smallImage: { width: SMALL_ICON, height: SMALL_ICON },
  smallValue: { fontFamily: playFonts.heading, fontSize: 28, lineHeight: 34, color: colors.text, fontVariant: ["tabular-nums"] },
  wide: { flex: 0, alignSelf: "stretch" },
  ratingValue: { flexShrink: 1, fontFamily: playFonts.heading, fontSize: 32, lineHeight: 40, color: colors.text, fontVariant: ["tabular-nums"] },
  ratingArrow: { color: colors.textMuted },
  deltaPill: { borderWidth: 2, borderRadius: radius.md, paddingHorizontal: spacing.sm, paddingVertical: 2 },
  deltaText: { fontFamily: playFonts.heading, fontSize: 20, lineHeight: 26, fontVariant: ["tabular-nums"] },
  notes: { fontFamily: playFonts.bodyBold, fontSize: 15, lineHeight: 20, color: colors.textMuted, textAlign: "center" },
  buttons: { alignSelf: "stretch", gap: spacing.lg, marginTop: spacing.xs },
  again: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: spacing.sm, alignSelf: "center", paddingVertical: spacing.xs },
  againPressed: { opacity: 0.6 },
  againText: { fontFamily: playFonts.heading, fontSize: 22, lineHeight: 28, color: colors.accent },
});
