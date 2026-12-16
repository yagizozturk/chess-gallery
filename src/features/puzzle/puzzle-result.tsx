import { Image, type ImageSource } from "expo-image";
import { SymbolView } from "expo-symbols";
import { type ReactNode, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Modal, StyleSheet, useWindowDimensions, View } from "react-native";
import Animated, { FadeIn, FadeInUp, Keyframe } from "react-native-reanimated";
import Svg, { Line } from "react-native-svg";

import type { JourneySection, SaveAttemptResult } from "@/api/types";
import { AppText } from "@/components/app-text";
import { Button } from "@/components/button";
import { Card, MODAL_EDGE } from "@/components/card";
import { TileMosaic } from "@/features/map/tile-mosaic";
import { PuzzleButton, Sparkle } from "@/features/puzzle/puzzle-ui";
import { colors, darkMapColors, playFonts, radius, spacing } from "@/theme";

// The solved popup: over the puzzle screen once the solve is saved (and the board's celebration is over).
// The painting so far, the new tile's cloth lifting (a medal when no tile opened), how it was solved
// (perfect, or with a hint), the brushes and the rating change, Continue.

const MEDAL: ImageSource = require("../../../assets/level/level-success-madalya.png");
const STAR: ImageSource = require("../../../assets/level/level-star.png");
const BRUSH: ImageSource = require("../../../assets/icons/icon-art-pen.png");

const MAX_CARD = 420;
const MAX_MEDAL = 170;
const MIN_MEDAL = 110;
const ROW_ICON = 46;
/** The painting's cream frame, as on the map's band. */
const PAINTING_FRAME = 5;
const MIN_PAINTING = 140;
const MAX_PAINTING = 240;
const COUNT_MS = 650;
// The card's heights are fixed, so its text may only grow so much.
const MAX_FONT_SCALE = 1.3;

/** The card comes in with one swell and settles: no spring, nothing that sways back and forth. */
const CARD_POP = new Keyframe({
  0: { opacity: 0, transform: [{ scale: 0.85 }] },
  60: { opacity: 1, transform: [{ scale: 1.05 }] },
  100: { opacity: 1, transform: [{ scale: 1 }] },
}).duration(320);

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
const formatDelta = (value: number) => (value > 0 ? `+${value}` : value < 0 ? `−${Math.abs(value)}` : "±0");

/** The medal with gold rays above its sides and two violet sparkles beside it; they fade in and stay still. */
function Medal({ size }: { size: number }) {
  const width = size * 1.8;
  const cx = width / 2;
  const cy = size * 0.42;
  const rays = [155, 125, 55, 25].map((degrees) => {
    const angle = (degrees * Math.PI) / 180;
    const from = size * 0.6;
    const to = size * 0.78;
    return {
      x1: cx + Math.cos(angle) * from,
      y1: cy - Math.sin(angle) * from,
      x2: cx + Math.cos(angle) * to,
      y2: cy - Math.sin(angle) * to,
    };
  });

  const sparkle = Math.round(size * 0.16);
  return (
    <View style={{ width, height: size }}>
      <Animated.View entering={FadeIn.delay(300).duration(250)} style={StyleSheet.absoluteFill}>
        <Svg width={width} height={size}>
          {rays.map((ray, index) => (
            <Line key={index} {...ray} stroke={colors.yellow} strokeWidth={size * 0.065} strokeLinecap="round" />
          ))}
        </Svg>
        <View style={[styles.sparkle, { left: cx - size * 0.82, top: cy + size * 0.02 }]}>
          <Sparkle size={sparkle} />
        </View>
        <View style={[styles.sparkle, { left: cx + size * 0.66, top: cy + size * 0.24 }]}>
          <Sparkle size={sparkle} />
        </View>
      </Animated.View>
      <Animated.View entering={FadeIn.delay(100).duration(250)} style={[styles.medal, { left: (width - size) / 2 }]}>
        <Image source={MEDAL} style={{ width: size, height: size }} contentFit="contain" accessibilityIgnoresInvertColors />
      </Animated.View>
    </View>
  );
}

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

type RowProps = { icon: ReactNode; title: string; /** Left out when there is nothing to add. */ note: string | null; value: ReactNode; delay: number };

function Row({ icon, title, note, value, delay }: RowProps) {
  return (
    <Animated.View entering={FadeInUp.delay(delay).duration(300)} style={styles.row} accessible>
      <View style={styles.rowIcon}>{icon}</View>
      <View style={styles.rowText}>
        <AppText style={styles.rowTitle} maxFontSizeMultiplier={MAX_FONT_SCALE}>
          {title}
        </AppText>
        {note ? (
          <AppText style={styles.rowNote} maxFontSizeMultiplier={MAX_FONT_SCALE}>
            {note}
          </AppText>
        ) : null}
      </View>
      <AppText style={styles.rowValue} maxFontSizeMultiplier={MAX_FONT_SCALE}>
        {value}
      </AppText>
    </Animated.View>
  );
}

type PuzzleResultProps = {
  visible: boolean;
  result: SaveAttemptResult | null;
  /** A hint was taken: "With a little help" instead of "Perfect!". */
  helped: boolean;
  /** The puzzle's section from the journey, for the painting; null when it is not known. */
  section: JourneySection | null;
  /** A tile image failed to load (most likely an expired signed URL): ask for fresh URLs. */
  onUrlExpired: () => void;
  onContinue: () => void;
  /** The same puzzle again, from the start (unrated, no brushes: the server counts only the first solve). */
  onPlayAgain: () => void;
};

/** The popup after a solve, over the board. Only Continue (or Android back) closes it. */
export function PuzzleResult({ visible, result, helped, section, onUrlExpired, onContinue, onPlayAgain }: PuzzleResultProps) {
  const { t } = useTranslation();
  const { width, height } = useWindowDimensions();
  const cardWidth = Math.min(width - 2 * spacing.lg, MAX_CARD);
  const medal = Math.round(Math.max(MIN_MEDAL, Math.min(MAX_MEDAL, cardWidth * 0.42, height * 0.2)));
  const paintingHeight = Math.round(Math.max(MIN_PAINTING, Math.min(MAX_PAINTING, height * 0.26)));
  const tileIndex = result?.revealed_tile_index ?? null;
  const showPainting = section !== null && section.status !== "locked" && tileIndex !== null;

  return (
    <Modal visible={visible && result !== null} transparent animationType="fade" statusBarTranslucent onRequestClose={onContinue}>
      <View style={styles.backdrop}>
        {result ? (
          <Animated.View entering={CARD_POP} style={{ width: cardWidth }} accessibilityViewIsModal>
            <Card style={styles.card} edge={MODAL_EDGE}>
              {showPainting ? (
                <PaintingSoFar
                  section={section}
                  tileIndex={tileIndex}
                  maxWidth={cardWidth - 2 * spacing.lg}
                  maxHeight={paintingHeight}
                  onUrlExpired={onUrlExpired}
                />
              ) : (
                <Medal size={medal} />
              )}
              <Animated.View entering={FadeInUp.delay(200).duration(300)} style={styles.heading}>
                <AppText style={styles.title} accessibilityRole="header" numberOfLines={1} adjustsFontSizeToFit maxFontSizeMultiplier={MAX_FONT_SCALE}>
                  {t("puzzle.result.title")}
                </AppText>
                <View style={styles.how}>
                  {helped ? (
                    <SymbolView name={{ ios: "lightbulb.max.fill", android: "lightbulb" }} size={26} tintColor={colors.yellow} />
                  ) : (
                    <SymbolView name={{ ios: "sparkles", android: "auto_awesome" }} size={24} tintColor={colors.yellow} />
                  )}
                  <AppText style={styles.howText} maxFontSizeMultiplier={MAX_FONT_SCALE}>
                    {t(helped ? "puzzle.result.helped" : "puzzle.result.perfect")}
                  </AppText>
                </View>
              </Animated.View>
              <Rewards result={result} />
              <Animated.View entering={FadeInUp.delay(700).duration(300)} style={styles.button}>
                <PuzzleButton title={t("puzzle.result.continue")} onPress={onContinue} />
                <Button
                  variant="secondary"
                  title={t("puzzle.result.playAgain")}
                  icon={<SymbolView name={{ ios: "arrow.counterclockwise", android: "replay" }} size={20} weight="bold" tintColor={colors.text} />}
                  onPress={onPlayAgain}
                />
              </Animated.View>
            </Card>
          </Animated.View>
        ) : null}
      </View>
    </Modal>
  );
}

/** The brushes this solve earned and what the rating did, in one box. */
function Rewards({ result }: { result: SaveAttemptResult }) {
  const { t } = useTranslation();
  const { coins } = result;
  const finalBonus = coins.final_bonus > 0;
  const collectionBonus = coins.full_collection > 0 || coins.achievements > 0;
  const coinsNote =
    coins.total === 0
      ? t("puzzle.result.noCoins")
      : finalBonus && collectionBonus
        ? t("puzzle.result.coinsBoth")
        : finalBonus
          ? t("puzzle.result.coinsFinal")
          : collectionBonus
            ? t("puzzle.result.coinsCollection")
            : // Brushes come only with a puzzle's first solve, and a solved step cannot be played again: nothing to say.
              null;

  const rated = result.rated && result.rating_delta !== null && result.rating_after !== null;
  const delta = rated ? Math.round(result.rating_delta ?? 0) : 0;
  const ratingNote = rated
    ? t("puzzle.result.ratingNow", { rating: Math.round(result.rating_after ?? 0) })
    : t("puzzle.result.ratingUnrated");

  return (
    <View style={styles.rewards}>
      <Row
        delay={400}
        icon={<Image source={BRUSH} style={styles.rowImage} contentFit="contain" />}
        title={t("puzzle.result.coins")}
        note={coinsNote}
        value={<CountUp to={coins.total} delay={400} format={formatCoins} />}
      />
      <View style={styles.divider} />
      <Row
        delay={550}
        icon={<Image source={STAR} style={styles.rowImage} contentFit="contain" />}
        title={t("puzzle.result.rating")}
        note={ratingNote}
        value={<CountUp to={delta} delay={550} format={formatDelta} />}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: colors.backdrop },
  card: {
    alignItems: "center",
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.xl,
    paddingBottom: spacing.xl,
    borderRadius: radius.xl + 8,
    borderWidth: 2,
    borderColor: colors.violetEdge,
    backgroundColor: colors.background,
  },
  medal: { position: "absolute", top: 0 },
  painting: {
    padding: PAINTING_FRAME,
    borderRadius: 8,
    backgroundColor: darkMapColors.frame,
    borderBottomWidth: 4,
    borderBottomColor: darkMapColors.frameShade,
  },
  sparkle: { position: "absolute" },
  heading: { alignItems: "center", gap: spacing.xs, alignSelf: "stretch" },
  title: { fontFamily: playFonts.heading, fontSize: 38, lineHeight: 46, color: colors.text, textAlign: "center" },
  how: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  howText: { fontFamily: playFonts.heading, fontSize: 22, lineHeight: 28, color: colors.accent },
  rewards: {
    alignSelf: "stretch",
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderRadius: radius.xl,
    borderWidth: 2,
    borderColor: colors.violetEdge,
    backgroundColor: colors.surface,
  },
  row: { flexDirection: "row", alignItems: "center", gap: spacing.md, paddingVertical: spacing.md },
  rowIcon: { width: ROW_ICON, height: ROW_ICON, alignItems: "center", justifyContent: "center" },
  rowImage: { width: ROW_ICON, height: ROW_ICON },
  rowText: { flex: 1, gap: 2 },
  rowTitle: { fontFamily: playFonts.heading, fontSize: 22, lineHeight: 27, color: colors.text },
  rowNote: { fontFamily: playFonts.bodyBold, fontSize: 15, lineHeight: 20, color: colors.accent },
  rowValue: { fontFamily: playFonts.heading, fontSize: 28, lineHeight: 34, color: colors.text, fontVariant: ["tabular-nums"] },
  divider: { height: 2, borderRadius: 1, backgroundColor: colors.violetEdge, opacity: 0.6 },
  button: { alignSelf: "stretch", marginTop: spacing.xs, gap: spacing.md },
});
