import { useQueryClient } from "@tanstack/react-query";
import { router, useLocalSearchParams } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { SymbolView } from "expo-symbols";
import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { ActivityIndicator, Alert, BackHandler, StyleSheet, useWindowDimensions, View } from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";

import { queryKeys } from "@/api/keys";
import { useProfile, useRating } from "@/api/profile";
import { AppText } from "@/components/app-text";
import { BackButton } from "@/components/back-button";
import { Button } from "@/components/button";
import { useAuth } from "@/features/auth/auth-provider";
import { useBasicsGiven } from "@/features/basics/use-basics";
import { TOP_BAR_HEIGHT, TopBar } from "@/features/map/top-bar";
import { OfflineBanner } from "@/features/offline/offline-banner";
import { usePlayJourney } from "@/features/offline/use-play-journey";
import { useFirstPuzzleEvents, useGreeting, useIsFirstPuzzle } from "@/features/onboarding/use-first-puzzle";
import { DayStreakScreen } from "@/features/puzzle/day-streak";
import { PuzzleStreakScreen } from "@/features/puzzle/puzzle-streak";
import { isStreakMilestone } from "@/features/puzzle/puzzle-streak-goal";
import { BoardOverEffects, BoardUnderEffects } from "@/features/puzzle/board/effects/board-layers";
import { BoardStage } from "@/features/puzzle/board/effects/board-stage";
import { useEffectHaptics } from "@/features/puzzle/board/effects/use-effect-haptics";
import { matedKing } from "@/features/puzzle/board/board-rules";
import { GalleryBoard } from "@/features/puzzle/board/gallery-board";
import { useBoardSize } from "@/features/puzzle/board/use-board-size";
import type { MasterWatch } from "@/features/puzzle/mentor/master-cues";
import { Mentor, type MentorStatus } from "@/features/puzzle/mentor/mentor";
import { setPendingReveal } from "@/features/puzzle/pending-reveal";
import { PuzzleResult } from "@/features/puzzle/puzzle-result";
import { solveAccuracy } from "@/features/puzzle/result-notes";
import { PuzzleButton, Sparkle } from "@/features/puzzle/puzzle-ui";
import { usePuzzlePlayer } from "@/features/puzzle/use-puzzle-player";
import { streakAfterSolve } from "@/features/puzzle/voice/voice-director";
import { useMasterVoice } from "@/features/puzzle/voice/use-master-voice";
import { noteSetback } from "@/features/review/review";
import { useBoardEffects } from "@/features/settings/board-effects-setting";
import { useBoardTheme } from "@/features/settings/board-theme-setting";
import { useCoordinatesShown } from "@/features/settings/coordinates-setting";
import { withButtonSound } from "@/features/sound/button-sound";
import { TitleCelebration } from "@/features/titles/title-celebration";
import { placeAt, type TitlePlace } from "@/features/titles/title-rules";
import { titleSeen } from "@/features/titles/title-seen";
import { track } from "@/lib/analytics";
import { recheckOnline } from "@/lib/network";
import { playFonts, puzzleColors, spacing } from "@/theme";

// The puzzle screen (specs/014-puzzle-screen): the map's dark wall, the stat pills, a violet board.
// Over the board the mentor says the status and the game's texts in a bubble (specs/020-mentor-bubble);
// under it, the theme and the moves. After the solve the result opens over the whole screen
// (specs/035-title-bar), then a new title's celebration, then a streak screen.
// With the board effects on (specs/019-board-effects) the board stands on a stage that moves it, and
// the effects draw under and over its pieces; off, the stage stands still and the layers are not there.

/** The board's frame, in the board theme's colours: its sides, and its deeper bottom edge. */
const FRAME = 5;
const FRAME_EDGE = 9;
const BOARD_RADIUS = 10;
/** Everything above and below the board (the bar, the mentor, the meta row, the hint), so it shrinks on short screens. */
const AROUND_BOARD = 380;
// The header's heights are fixed, so its text may only grow so much.
const MAX_FONT_SCALE = 1.3;

/** The map must not celebrate this title (again). */
function markTitleShown(userId: string, place: TitlePlace) {
  titleSeen.note(userId, place);
  titleSeen.celebrated(userId, place);
}

export default function PuzzleScreen() {
  const { t } = useTranslation();
  const { chapterId, sectionId } = useLocalSearchParams<{ chapterId: string; sectionId?: string }>();
  const effectsOn = useBoardEffects();
  const boardTheme = useBoardTheme();
  // The map as the player has it, with the offline solves on top (specs/030-offline-play).
  const { data: journey, pendingSync } = usePlayJourney();
  const auth = useAuth();
  const userId = auth.status === "signed-in" ? auth.session.user.id : null;
  // Never shown: offline, the "give up?" question works out the loss from it.
  const rating = useRating(userId).data ?? null;
  const firstPuzzle = useIsFirstPuzzle(journey);
  // "Your first masterpiece", "Your first piece!": not for a player the lessons gave them (specs/038).
  const given = useBasicsGiven();
  const greets = firstPuzzle && !given.painting;
  const player = usePuzzlePlayer(chapterId, { effects: effectsOn, quietSetup: greets, journey, rating });
  const greeting = useGreeting(greets, player.engine);
  const firstPuzzleQuit = useFirstPuzzleEvents({
    first: firstPuzzle,
    level: useProfile(userId).data?.start_level ?? null,
    started: player.engine !== null,
    result: player.result,
  });
  const events = effectsOn ? player.events : null;
  useEffectHaptics(events);
  const coordinates = useCoordinatesShown();
  const queryClient = useQueryClient();
  const { height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const boardSize = useBoardSize({
    horizontalPadding: spacing.lg + FRAME,
    maxHeight: height - insets.top - insets.bottom - AROUND_BOARD,
  });

  const confirmAbandon = () => {
    if (player.status === "loading" || player.status === "error" || player.status === "unavailable") {
      router.back();
      return;
    }
    const loss = player.abandonLoss;
    const cost = loss ? `${t(loss.about ? "puzzle.abandonCostAbout" : "puzzle.abandonCost", { count: loss.amount })} ` : "";
    Alert.alert(t("puzzle.abandonTitle"), cost + t("puzzle.abandonBody"), [
      { text: t("puzzle.keepPlaying"), style: "cancel" },
      {
        text: t("puzzle.abandonConfirm"),
        style: "destructive",
        onPress: () => {
          // Giving up is a setback: no review prompt right after it (specs/029).
          noteSetback();
          firstPuzzleQuit();
          // The first puzzle has nothing to lose yet: straight to the map.
          player.abandon(() => router.back(), { silent: firstPuzzle });
        },
      },
    ]);
  };

  // An error screen (the puzzle did not load, or the solve was not saved) is a setback too.
  const failed = player.status === "error" || player.saveFailed;
  useEffect(() => {
    if (failed) noteSetback();
  }, [failed]);

  // The tile this solve opened, and the section if it was the last one (specs/029). A section named
  // before was completed then: its last step does not complete it again.
  const sectionIndex = journey?.sections.findIndex((s) => s.section_id === sectionId) ?? -1;
  const section = journey?.sections[sectionIndex];
  const solved = player.result;
  useEffect(() => {
    if (!solved || !section || solved.revealed_tile_index === null) return;
    const open = new Set([...section.tiles.map((tile) => tile.tile_index), solved.revealed_tile_index]);
    const tiles = { section_number: sectionIndex + 1, tiles_open: open.size, total_tiles: section.total_tiles };
    track("tile_revealed", { ...tiles, tile_index: solved.revealed_tile_index });
    if (solved.section_completed && !section.guessed_correctly) track("section_completed", { ...tiles, method: "solve" });
    // Once per result: the journey refetched after the save must not send it again.
  }, [solved]);

  /**
   * A streak screen once, after the result: the day streak at the day's first solve (specs/024-day-streak-screen),
   * else the puzzle streak when a clean first solve takes the clean streak to a milestone (specs/033-puzzle-streak-screen;
   * not offline, where the streak waits for the sync). Continue or Play again on the result open it, and
   * its Continue does what was pressed.
   */
  const [streakScreen, setStreakScreen] = useState<{ kind: "day" | "puzzle"; then: "continue" | "again" } | null>(null);
  const [streakSeen, setStreakSeen] = useState(false);
  const dayStreak = player.result?.day_streak ?? null;
  const puzzleStreak = player.result?.streak ?? null;
  const streakKind = (): "day" | "puzzle" | null => {
    const result = player.result;
    if (!result || streakSeen) return null;
    if (dayStreak?.first_today) return "day";
    if (result.clean && result.rated && !result.pending && isStreakMilestone(result.streak.current)) return "puzzle";
    return null;
  };
  /** A new title (specs/035-title-bar): its celebration comes after the result, before the streak screens. */
  const [newTitle, setNewTitle] = useState<{ place: TitlePlace; then: "continue" | "again" } | null>(null);
  const [titleShown, setTitleShown] = useState(false);
  const titleReached = (): TitlePlace | null => {
    const balance = player.result?.balance;
    const rules = journey?.brush_rules;
    if (!balance || !rules || titleShown || player.result?.pending) return null;
    const place = placeAt(balance.after, rules);
    return place.title > placeAt(balance.before, rules).title ? place : null;
  };
  const onTitleContinue = () => {
    const then = newTitle?.then ?? "continue";
    setNewTitle(null);
    afterTitle(then);
  };
  const afterResult = (then: "continue" | "again") => {
    const place = titleReached();
    // The first solve ends on the map: no title, no streak.
    if (firstPuzzle) {
      if (place && userId) markTitleShown(userId, place);
      onContinue();
      return;
    }
    if (!place) {
      afterTitle(then);
      return;
    }
    setTitleShown(true);
    if (userId) markTitleShown(userId, place);
    setNewTitle({ place, then });
  };
  const afterTitle = (then: "continue" | "again") => {
    const kind = streakKind();
    if (kind) {
      setStreakSeen(true);
      setStreakScreen({ kind, then });
    } else if (then === "continue") onContinue();
    else onPlayAgain();
  };
  const onStreakContinue = () => {
    const then = streakScreen?.then;
    setStreakScreen(null);
    if (then === "again") onPlayAgain();
    else onContinue();
  };

  /** The close button and Android back: Continue on the result (and the screens after it), skip a celebration, otherwise ask first. */
  const onBack = () => {
    if (streakScreen) onStreakContinue();
    else if (newTitle) onTitleContinue();
    else if (player.status === "result") afterResult("continue");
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

  /**
   * What the map does when the player is back (the next step into view, the guess notice at the 4th
   * tile, the final painting). Only a solve that opened a tile sets it: a replay's result must not wipe
   * out the first solve's, kept from before Play again.
   */
  const keepReveal = () => {
    const result = player.result;
    if (result && sectionId && chapterId && result.revealed_tile_index !== null) {
      setPendingReveal({ sectionId, chapterId, tileIndex: result.revealed_tile_index });
    }
  };

  const onContinue = () => {
    keepReveal();
    router.back();
  };

  /** The same step again: a fresh screen, and the server hands out the puzzle this step was solved with. */
  const onPlayAgain = () => {
    keepReveal();
    // `visit` makes it a new screen, so the player starts over with nothing left of this one.
    router.replace({ pathname: "/puzzle/[chapterId]", params: { chapterId, ...(sectionId ? { sectionId } : {}), visit: String(Date.now()) } });
  };

  /** "Try again" on a step that is not on the device: the puzzle opens once the connection is back. */
  const [checking, setChecking] = useState(false);
  const retryOffline = async () => {
    setChecking(true);
    const online = await recheckOnline();
    setChecking(false);
    if (online) onPlayAgain();
  };

  const engine = player.engine;
  const side = engine?.playerSide ?? "w";
  const orientation = side === "w" ? "white" : "black";
  const squareSize = boardSize / 8;
  const assignment = player.assignment;
  const themeName = assignment?.theme_slug
    ? t(`themes.${assignment.theme_slug}` as "themes.fork", { defaultValue: assignment.theme_title ?? assignment.theme_slug })
    : null;

  // The bubble says whose move it is; feedback takes its place until the next move.
  const status = ((): MentorStatus => {
    if (greeting) return { text: t("puzzle.first.greeting"), tone: "plain", alone: true };
    switch (player.status) {
      case "loading":
        return { text: t("puzzle.status.loading"), tone: "plain" };
      case "intro":
        return { text: t("puzzle.status.opponent"), tone: "plain" };
      case "saving":
        return { text: t("puzzle.status.saving"), tone: "plain" };
      default:
        if (engine?.phase === "solved")
          return { text: t(player.lastFeedback === "alternative" ? "puzzle.status.alternative" : "puzzle.status.solved"), tone: "correct" };
        if (engine?.phase === "opponent") return { text: t("puzzle.status.opponent"), tone: "plain" };
        if (player.lastFeedback === "wrong") return { text: t("puzzle.status.wrong"), tone: "wrong" };
        if (player.lastFeedback === "correct") return { text: t("puzzle.status.correct"), tone: "correct" };
        if (player.restarted) return { text: t("puzzle.status.restarted"), tone: "plain" };
        return { text: t(`puzzle.toPlay.${side}`), tone: "plain" };
    }
  })();
  const boardWidth = boardSize + FRAME * 2;

  // What the next hint leaves of the brushes; nothing after a wrong move, when hints cost no more.
  const { hintKeeps } = player;
  const hintNote =
    hintKeeps === null || player.hintsLeft === 0
      ? undefined
      : hintKeeps === 0
        ? t("puzzle.hintNone")
        : hintKeeps === 0.5
          ? t("puzzle.hintHalf")
          : t("puzzle.hintShare", { percent: Math.round(hintKeeps * 100) });

  // What the Master over the board reacts to: the moves, the hints, the solve and its checkmate, and
  // the player's turn with nothing moving (he thinks then).
  const puzzleSolved = engine?.phase === "solved";
  const solvedFen = puzzleSolved ? engine.fen : null;
  const mate = useMemo(() => (solvedFen ? matedKing(solvedFen) !== null : false), [solvedFen]);
  const watch = useMemo<MasterWatch>(
    () => ({
      correct: engine?.correctMoveCount ?? 0,
      wrong: engine?.wrongMoveCount ?? 0,
      hints: engine?.hintCount ?? 0,
      solved: puzzleSolved,
      mate,
      waiting: player.interactive,
    }),
    [engine?.correctMoveCount, engine?.wrongMoveCount, engine?.hintCount, puzzleSolved, mate, player.interactive],
  );

  // The Master's voice (specs/031-character-voice). The streak a solve reaches is known before the
  // server says it: from the map as it was when the step opened (a step played again does not count).
  const [streakBefore, setStreakBefore] = useState<{ streak: number; replay: boolean } | null>(null);
  useEffect(() => {
    if (streakBefore || !journey || !chapterId) return;
    const replay = journey.sections.some((s) => s.chapters.some((c) => c.chapter_id === chapterId && c.completed));
    setStreakBefore({ streak: journey.player.clean_streak, replay });
  }, [chapterId, journey, streakBefore]);
  const clean = (engine?.wrongMoveCount ?? 0) === 0 && (engine?.hintCount ?? 0) === 0;
  const voiceLine = useMasterVoice({
    phase: engine?.phase ?? null,
    side,
    correct: engine?.correctMoveCount ?? 0,
    wrong: engine?.wrongMoveCount ?? 0,
    hints: engine?.hintCount ?? 0,
    waiting: player.interactive,
    mate,
    streak: streakBefore ? streakAfterSolve({ before: streakBefore.streak, clean, replay: streakBefore.replay }) : null,
    quiet: greeting,
  });
  const voiceText = voiceLine ? t(`voice.lines.${voiceLine}` as "voice.lines.excellent") : null;

  const back = (
    <BackButton onPress={onBack} accessibilityLabel={player.status === "celebrating" ? t("puzzle.effects.skip") : t("puzzle.abandon")} />
  );
  const header = (
    <>
      {journey ? (
        <TopBar coins={journey.player.coins} cleanStreak={journey.player.clean_streak} leading={back} pending={pendingSync} />
      ) : (
        <View style={styles.headerFallback}>{back}</View>
      )}
      {/* Absolute children skip the safe area's padding: under the bar, from the top inset. */}
      <View pointerEvents="none" style={[styles.offlineBanner, { top: insets.top + TOP_BAR_HEIGHT }]}>
        <OfflineBanner />
      </View>
    </>
  );

  return (
    <View style={styles.root}>
      <StatusBar style="light" />
      <SafeAreaView style={styles.fill} edges={["top", "bottom"]}>
        {header}

        {player.status === "unavailable" ? (
          // Offline, and the downloaded steps do not hold this one.
          <View style={styles.center}>
            <AppText style={styles.errorTitle}>{t("offline.needed")}</AppText>
            <AppText style={styles.unavailableDetail}>{t("offline.packEnd")}</AppText>
            <PuzzleButton title={t("common.retry")} loading={checking} onPress={() => void retryOffline()} />
            <Button variant="ghost" title={t("common.back")} onPress={() => router.back()} />
          </View>
        ) : player.status === "error" ? (
          <View style={styles.center}>
            <AppText style={styles.errorTitle}>{t("puzzle.loadError")}</AppText>
            <AppText style={styles.unavailableDetail}>{t("common.errorMessage")}</AppText>
            <PuzzleButton title={t("common.retry")} onPress={onPlayAgain} />
            <Button variant="ghost" title={t("common.back")} onPress={() => router.back()} />
          </View>
        ) : (
          <View style={styles.body}>
            <View style={styles.mentor}>
              <Mentor events={events} status={status} watch={watch} width={boardWidth} voiceText={voiceText} />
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
              <View style={[styles.frame, { backgroundColor: boardTheme.frame, borderBottomColor: boardTheme.frameEdge }]}>
                {engine ? (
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
                ) : (
                  <View style={[styles.boardPlaceholder, { width: boardSize, height: boardSize, backgroundColor: boardTheme.dark }]}>
                    <ActivityIndicator color={puzzleColors.text} />
                  </View>
                )}
              </View>
            </BoardStage>

            <View style={[styles.meta, { width: boardWidth }]}>
              {assignment ? (
                <View style={styles.metaItems}>
                  {themeName ? (
                    <View style={styles.metaItem}>
                      <SymbolView name={{ ios: "scope", android: "track_changes" }} size={20} weight="bold" tintColor={puzzleColors.metaIcon} />
                      <AppText style={styles.metaText} numberOfLines={1} maxFontSizeMultiplier={MAX_FONT_SCALE}>
                        {themeName}
                      </AppText>
                    </View>
                  ) : null}
                </View>
              ) : (
                <View style={styles.metaItems} />
              )}
              {engine ? (
                <View style={styles.moves}>
                  <AppText style={styles.movesText} maxFontSizeMultiplier={MAX_FONT_SCALE}>
                    {t("puzzle.moves", { found: player.movesFound, total: player.movesTotal })}
                  </AppText>
                </View>
              ) : null}
            </View>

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
                      note={hintNote}
                      disabled={!player.canHint}
                      icon={
                        <SymbolView
                          name={{ ios: "lightbulb.max.fill", android: "lightbulb" }}
                          size={26}
                          tintColor={player.canHint ? puzzleColors.hintText : puzzleColors.disabledText}
                        />
                      }
                      onPress={player.hint}
                      pressSound={false}
                    />
                  </View>
                  <Sparkle />
                </View>
              )}
            </View>
          </View>
        )}
      </SafeAreaView>
      <PuzzleResult
        visible={player.status === "result"}
        result={player.result}
        accuracy={engine ? solveAccuracy(engine) : 100}
        hints={engine?.hintCount ?? 0}
        mistakes={engine?.wrongMoveCount ?? 0}
        section={section ?? null}
        rules={journey?.brush_rules}
        coins={journey?.player.coins ?? 0}
        firstPiece={firstPuzzle && !given.piece}
        onUrlExpired={() => void queryClient.invalidateQueries({ queryKey: queryKeys.journeyAll })}
        onContinue={() => afterResult("continue")}
        onPlayAgain={() => afterResult("again")}
      />
      {newTitle ? <TitleCelebration place={newTitle.place} onContinue={onTitleContinue} /> : null}
      <DayStreakScreen visible={streakScreen?.kind === "day"} streak={dayStreak} onContinue={onStreakContinue} />
      <PuzzleStreakScreen visible={streakScreen?.kind === "puzzle"} streak={puzzleStreak} onContinue={onStreakContinue} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: puzzleColors.wall },
  fill: { flex: 1 },
  // Over the mentor's space, so the board does not move when the connection goes.
  offlineBanner: { position: "absolute", left: 0, right: 0, alignItems: "center", zIndex: 3 },
  unavailableDetail: { fontFamily: playFonts.body, fontSize: 16, lineHeight: 22, color: puzzleColors.meta, textAlign: "center" },
  headerFallback: { height: TOP_BAR_HEIGHT, justifyContent: "center", paddingHorizontal: spacing.lg },
  body: { flex: 1, alignItems: "center", gap: spacing.md },
  // The character's hands rest on the board's frame, over it.
  mentor: { zIndex: 2, marginBottom: -spacing.md },
  meta: { minHeight: 36, flexDirection: "row", alignItems: "center", gap: spacing.sm, paddingHorizontal: spacing.xs },
  metaItems: { flex: 1, gap: 2 },
  metaItem: { flexDirection: "row", alignItems: "center", gap: 6 },
  metaText: { flexShrink: 1, fontFamily: playFonts.bodyBold, fontSize: 18, lineHeight: 24, color: puzzleColors.meta },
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
    borderBottomWidth: FRAME_EDGE,
  },
  boardPlaceholder: { alignItems: "center", justifyContent: "center", borderRadius: BOARD_RADIUS },
  actions: { flex: 1, alignSelf: "stretch", justifyContent: "center", paddingHorizontal: spacing.lg, paddingBottom: spacing.sm },
  hintRow: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  hintButton: { flex: 1 },
  saveFailed: { gap: spacing.sm },
  center: { flex: 1, alignItems: "center", justifyContent: "center", gap: spacing.md, padding: spacing.xl },
  errorTitle: { fontFamily: playFonts.heading, fontSize: 24, lineHeight: 30, color: puzzleColors.text, textAlign: "center" },
  errorDetail: { fontFamily: playFonts.body, fontSize: 15, color: puzzleColors.wrong, textAlign: "center" },
});
