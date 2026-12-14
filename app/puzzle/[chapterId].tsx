import { router, useLocalSearchParams } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { SymbolView } from "expo-symbols";
import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import { ActivityIndicator, Alert, BackHandler, StyleSheet, useWindowDimensions, View } from "react-native";
import Animated, {
  FadeIn,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withTiming,
} from "react-native-reanimated";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";

import { useJourney } from "@/api/journey";
import { AppText } from "@/components/app-text";
import { BackButton } from "@/components/back-button";
import { TOP_BAR_HEIGHT, TopBar } from "@/features/map/top-bar";
import { BoardOverEffects, BoardUnderEffects } from "@/features/puzzle/board/effects/board-layers";
import { BoardStage } from "@/features/puzzle/board/effects/board-stage";
import { useEffectHaptics } from "@/features/puzzle/board/effects/use-effect-haptics";
import { GalleryBoard } from "@/features/puzzle/board/gallery-board";
import { PieceArt } from "@/features/puzzle/board/piece-art";
import { useBoardSize } from "@/features/puzzle/board/use-board-size";
import { setPendingReveal } from "@/features/puzzle/pending-reveal";
import { PuzzleResult } from "@/features/puzzle/puzzle-result";
import { PuzzleButton, Sparkle } from "@/features/puzzle/puzzle-ui";
import { usePuzzlePlayer } from "@/features/puzzle/use-puzzle-player";
import { useBoardEffects } from "@/features/settings/board-effects-setting";
import { useCoordinatesShown } from "@/features/settings/coordinates-setting";
import { boardColors, playFonts, puzzleColors, spacing } from "@/theme";

// The puzzle screen (specs/014-puzzle-screen): the map's dark wall, the stat pills, a violet board.
// With the board effects on (specs/019-board-effects) the board stands on a stage that moves it, and
// the effects draw under and over its pieces; off, the stage stands still and the layers are not there.

/** The board's violet frame: its sides, and its deeper bottom edge. */
const FRAME = 5;
const FRAME_EDGE = 9;
const BOARD_RADIUS = 10;
/** Everything above and below the board, so it shrinks on short screens. */
const AROUND_BOARD = 380;
// The header's heights are fixed, so its text may only grow so much.
const MAX_FONT_SCALE = 1.3;

export default function PuzzleScreen() {
  const { t } = useTranslation();
  const { chapterId, sectionId, n, total } = useLocalSearchParams<{
    chapterId: string;
    sectionId?: string;
    n?: string;
    total?: string;
  }>();
  const step = Number(n ?? 1);
  const steps = Number(total ?? 1);
  const effectsOn = useBoardEffects();
  const player = usePuzzlePlayer(chapterId, { effects: effectsOn });
  const events = effectsOn ? player.events : null;
  useEffectHaptics(events);
  const coordinates = useCoordinatesShown();
  const { data: journey } = useJourney();
  const { height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const boardSize = useBoardSize({
    horizontalPadding: spacing.lg + FRAME,
    maxHeight: height - insets.top - insets.bottom - AROUND_BOARD,
  });

  // A wrong move shakes the board.
  const shake = useSharedValue(0);
  useEffect(() => {
    if (player.wrongCount === 0) return;
    shake.value = withSequence(
      withTiming(-9, { duration: 50 }),
      withTiming(9, { duration: 70 }),
      withTiming(-6, { duration: 60 }),
      withTiming(4, { duration: 50 }),
      withTiming(0, { duration: 40 }),
    );
  }, [player.wrongCount, shake]);
  const shakeStyle = useAnimatedStyle(() => ({ transform: [{ translateX: shake.value }] }));

  const confirmAbandon = () => {
    if (player.status === "loading" || player.status === "error") {
      router.back();
      return;
    }
    Alert.alert(t("puzzle.abandonTitle"), t("puzzle.abandonBody"), [
      { text: t("puzzle.keepPlaying"), style: "cancel" },
      { text: t("puzzle.abandonConfirm"), style: "destructive", onPress: () => player.abandon(() => router.back()) },
    ]);
  };

  /** The close button and Android back: Continue on the result, skip a celebration, otherwise ask first. */
  const onBack = () => {
    if (player.status === "result") onContinue();
    else if (player.status === "celebrating") player.skipCelebration();
    else confirmAbandon();
  };

  useEffect(() => {
    const subscription = BackHandler.addEventListener("hardwareBackPress", () => {
      onBack();
      return true;
    });
    return () => subscription.remove();
  });

  const onContinue = () => {
    const result = player.result;
    if (result && sectionId) {
      setPendingReveal({ sectionId, tileIndex: result.revealed_tile_index, guessUnlocked: result.guess_unlocked });
    }
    router.back();
  };

  const engine = player.engine;
  const side = engine?.playerSide ?? "w";
  const orientation = side === "w" ? "white" : "black";
  const squareSize = boardSize / 8;
  const assignment = player.assignment;
  const themeName = assignment?.theme_slug
    ? t(`themes.${assignment.theme_slug}` as "themes.fork", { defaultValue: assignment.theme_title ?? assignment.theme_slug })
    : null;

  // The line over the board says whose move it is; feedback takes its place until the next move.
  const status = (() => {
    switch (player.status) {
      case "loading":
        return { text: t("puzzle.status.loading"), color: puzzleColors.text };
      case "intro":
        return { text: t("puzzle.status.opponent"), color: puzzleColors.text };
      case "saving":
        return { text: t("puzzle.status.saving"), color: puzzleColors.text };
      default:
        if (engine?.phase === "solved")
          return { text: t(player.lastFeedback === "alternative" ? "puzzle.status.alternative" : "puzzle.status.solved"), color: puzzleColors.correct };
        if (engine?.phase === "opponent") return { text: t("puzzle.status.opponent"), color: puzzleColors.text };
        if (player.lastFeedback === "wrong") return { text: t("puzzle.status.wrong"), color: puzzleColors.wrong };
        if (player.lastFeedback === "correct") return { text: t("puzzle.status.correct"), color: puzzleColors.correct };
        if (player.restarted) return { text: t("puzzle.status.restarted"), color: puzzleColors.text };
        return { text: t(`puzzle.toPlay.${side}`), color: puzzleColors.text };
    }
  })();

  const back = (
    <BackButton onPress={onBack} accessibilityLabel={player.status === "celebrating" ? t("puzzle.effects.skip") : t("puzzle.abandon")} />
  );
  const header = journey ? (
    <TopBar coins={journey.player.coins} cleanStreak={journey.player.clean_streak} leading={back} />
  ) : (
    <View style={styles.headerFallback}>{back}</View>
  );

  if (player.status === "result" && player.result) {
    return (
      <View style={styles.root}>
        <StatusBar style="light" />
        <SafeAreaView style={styles.fill} edges={["top", "bottom"]}>
          <PuzzleResult result={player.result} step={step} total={steps} onContinue={onContinue} />
        </SafeAreaView>
      </View>
    );
  }

  return (
    <View style={styles.root}>
      <StatusBar style="light" />
      <SafeAreaView style={styles.fill} edges={["top", "bottom"]}>
        {header}
        <AppText style={styles.title} maxFontSizeMultiplier={MAX_FONT_SCALE}>
          {t("puzzle.title", { n: step, total: steps })}
        </AppText>

        {player.status === "error" ? (
          <View style={styles.center}>
            <AppText style={styles.errorTitle}>{t("puzzle.loadError")}</AppText>
            {player.error ? <AppText style={styles.errorDetail}>{player.error.message}</AppText> : null}
            <PuzzleButton title={t("common.back")} onPress={() => router.back()} />
          </View>
        ) : (
          <View style={styles.body}>
            <View style={styles.meta}>
              {assignment ? (
                <>
                  {themeName ? (
                    <>
                      <View style={styles.metaItem}>
                        <SymbolView name={{ ios: "scope", android: "track_changes" }} size={20} weight="bold" tintColor={puzzleColors.metaIcon} />
                        <AppText style={styles.metaText} numberOfLines={1} maxFontSizeMultiplier={MAX_FONT_SCALE}>
                          {themeName}
                        </AppText>
                      </View>
                      <View style={styles.metaDivider} />
                    </>
                  ) : null}
                  <View style={styles.metaItem}>
                    <SymbolView name={{ ios: "star.fill", android: "star" }} size={20} tintColor={puzzleColors.metaIcon} />
                    <AppText style={styles.metaText} maxFontSizeMultiplier={MAX_FONT_SCALE}>
                      {t("puzzle.rating", { rating: assignment.puzzle_rating })}
                    </AppText>
                  </View>
                </>
              ) : null}
            </View>

            <View style={[styles.prompt, { width: boardSize + FRAME * 2 }]}>
              <PieceArt type="p" color={side} size={34} />
              <Animated.View key={status.text} entering={FadeIn.duration(180)} style={styles.promptTextBox}>
                <AppText style={[styles.promptText, { color: status.color }]} numberOfLines={2} maxFontSizeMultiplier={MAX_FONT_SCALE}>
                  {status.text}
                </AppText>
              </Animated.View>
              {engine ? (
                <View style={styles.moves}>
                  <AppText style={styles.movesText} maxFontSizeMultiplier={MAX_FONT_SCALE}>
                    {t("puzzle.moves", { found: player.movesFound, total: player.movesTotal })}
                  </AppText>
                </View>
              ) : null}
            </View>

            <BoardStage
              events={events}
              boardSize={boardSize}
              orientation={orientation}
              frame={FRAME}
              // While the solving move is celebrated, a tap on the board skips to the result.
              onSkip={player.status === "celebrating" ? player.skipCelebration : undefined}
              skipLabel={t("puzzle.effects.skip")}
              style={styles.stage}
            >
              <Animated.View style={[styles.frame, shakeStyle]}>
                {engine ? (
                  <View onLayout={player.onBoardReady}>
                    <GalleryBoard
                      key={assignment?.attempt_id}
                      ref={player.boardRef}
                      // The starting position only: later positions come through the board's own moves.
                      fen={assignment?.start_fen ?? engine.fen}
                      orientation={orientation}
                      size={boardSize}
                      interactive={player.interactive}
                      marks={player.marks}
                      coordinates={coordinates}
                      cornerRadius={BOARD_RADIUS}
                      underlay={events ? <BoardUnderEffects events={events} squareSize={squareSize} orientation={orientation} /> : null}
                      overlay={events ? <BoardOverEffects events={events} squareSize={squareSize} orientation={orientation} /> : null}
                      onMove={player.onMove}
                    />
                  </View>
                ) : (
                  <View style={[styles.boardPlaceholder, { width: boardSize, height: boardSize }]}>
                    <ActivityIndicator color={puzzleColors.text} />
                  </View>
                )}
              </Animated.View>
            </BoardStage>

            <View style={styles.actions}>
              {player.saveFailed ? (
                <View style={styles.saveFailed}>
                  <AppText style={styles.errorDetail}>{t("puzzle.saveError")}</AppText>
                  <PuzzleButton title={t("common.retry")} onPress={() => player.retrySave()} />
                </View>
              ) : (
                <View style={styles.hintRow}>
                  <Sparkle />
                  <View style={styles.hintButton}>
                    <PuzzleButton
                      title={player.hintsLeft > 0 ? `${t("puzzle.hint")} · ${t("puzzle.hintsLeft", { count: player.hintsLeft })}` : t("puzzle.noHints")}
                      disabled={!player.canHint}
                      icon={
                        <SymbolView
                          name={{ ios: "lightbulb.max.fill", android: "lightbulb" }}
                          size={26}
                          tintColor={player.canHint ? puzzleColors.hintText : puzzleColors.disabledText}
                        />
                      }
                      onPress={player.hint}
                    />
                  </View>
                  <Sparkle />
                </View>
              )}
            </View>
          </View>
        )}
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: puzzleColors.wall },
  fill: { flex: 1 },
  headerFallback: { height: TOP_BAR_HEIGHT, justifyContent: "center", paddingHorizontal: spacing.lg },
  title: { fontFamily: playFonts.heading, fontSize: 30, lineHeight: 36, color: puzzleColors.text, textAlign: "center", marginTop: spacing.sm },
  body: { flex: 1, alignItems: "center", gap: spacing.md },
  meta: { minHeight: 26, flexDirection: "row", alignItems: "center", gap: spacing.md, paddingHorizontal: spacing.lg },
  metaItem: { flexShrink: 1, flexDirection: "row", alignItems: "center", gap: 6 },
  metaText: { flexShrink: 1, fontFamily: playFonts.bodyBold, fontSize: 18, lineHeight: 24, color: puzzleColors.meta },
  metaDivider: { width: 2, height: 22, borderRadius: 1, backgroundColor: puzzleColors.divider },
  prompt: { flexDirection: "row", alignItems: "center", gap: spacing.sm, minHeight: 48, paddingHorizontal: spacing.xs, marginTop: spacing.xs },
  promptTextBox: { flex: 1 },
  promptText: { fontFamily: playFonts.heading, fontSize: 24, lineHeight: 29 },
  moves: {
    paddingHorizontal: spacing.lg,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: puzzleColors.button,
    borderBottomWidth: 3,
    borderBottomColor: puzzleColors.buttonEdge,
  },
  movesText: { fontFamily: playFonts.bodyBold, fontSize: 17, lineHeight: 22, color: puzzleColors.text, fontVariant: ["tabular-nums"] },
  // A piece dragged off the board, and the board brought closer by the camera, pass over what follows.
  stage: { zIndex: 1 },
  frame: {
    padding: FRAME,
    borderRadius: BOARD_RADIUS + FRAME,
    backgroundColor: puzzleColors.frame,
    borderBottomWidth: FRAME_EDGE,
    borderBottomColor: puzzleColors.frameEdge,
  },
  boardPlaceholder: { alignItems: "center", justifyContent: "center", borderRadius: BOARD_RADIUS, backgroundColor: boardColors.dark },
  actions: { flex: 1, alignSelf: "stretch", justifyContent: "center", paddingHorizontal: spacing.lg, paddingBottom: spacing.sm },
  hintRow: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  hintButton: { flex: 1 },
  saveFailed: { gap: spacing.sm },
  center: { flex: 1, alignItems: "center", justifyContent: "center", gap: spacing.md, padding: spacing.xl },
  errorTitle: { fontFamily: playFonts.heading, fontSize: 24, lineHeight: 30, color: puzzleColors.text, textAlign: "center" },
  errorDetail: { fontFamily: playFonts.body, fontSize: 15, color: puzzleColors.wrong, textAlign: "center" },
});
