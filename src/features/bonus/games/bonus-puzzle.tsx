import { SymbolView } from "expo-symbols";
import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { ActivityIndicator, StyleSheet, View } from "react-native";

import type { BonusAnswer, PuzzleAssignment } from "@/api/types";
import { AppText } from "@/components/app-text";
import { GamePlayers } from "@/features/bonus/games/game-players";
import { BOARD_FRAME, BOARD_RADIUS, GameLayout, SendFailed, useBonusAnswer, useBonusBoardSize } from "@/features/bonus/games/parts";
import type { BonusGameProps } from "@/features/bonus/games/types";
import { prizeAfterHints } from "@/features/bonus/hint-prize";
import { matedKing } from "@/features/puzzle/board/board-rules";
import { BoardOverEffects, BoardUnderEffects } from "@/features/puzzle/board/effects/board-layers";
import { BoardStage } from "@/features/puzzle/board/effects/board-stage";
import { useEffectHaptics } from "@/features/puzzle/board/effects/use-effect-haptics";
import { GalleryBoard } from "@/features/puzzle/board/gallery-board";
import type { MentorStatus } from "@/features/puzzle/mentor/mentor";
import { PuzzleButton } from "@/features/puzzle/puzzle-ui";
import { usePuzzlePlayer } from "@/features/puzzle/use-puzzle-player";
import { useBoardEffects } from "@/features/settings/board-effects-setting";
import { useCoordinatesShown } from "@/features/settings/coordinates-setting";
import { puzzleColors, spacing } from "@/theme";

/**
 * Finish Like a Master and the famous games: a line to find, on the puzzle player with its hints, sounds
 * and effects (use-puzzle-player.ts, `bonus`). As with a step, a wrong move may be tried again: solved is won.
 * A famous game names its players under the board and gives two hints on every move, each for a few brushes.
 */
export function BonusPuzzleGame({ start, info, onDone }: BonusGameProps) {
  const { t } = useTranslation();
  const size = useBonusBoardSize();
  const effectsOn = useBoardEffects();
  const coordinates = useCoordinatesShown();
  const { send, retry, failed } = useBonusAnswer(start.attempt_id);
  const [answer, setAnswer] = useState<BonusAnswer | null>(null);
  const famous = start.type === "famous_game";
  // As it was when the try began: the win refreshes `info` while the board still celebrates.
  const [wonBefore] = useState(info.won);

  const assignment = useMemo(
    (): PuzzleAssignment => ({
      attempt_id: start.attempt_id,
      puzzle_id: start.attempt_id,
      puzzle_type: famous ? "famous_game" : "tactic",
      puzzle_rating: 0,
      start_fen: start.start_fen,
      setup_move: start.puzzle?.setup_move ?? "",
      moves: start.puzzle?.moves ?? "",
      started_at: "",
      is_final: false,
      already_completed: false,
      theme_slug: null,
      theme_title: null,
    }),
    [start, famous],
  );
  const player = usePuzzlePlayer(undefined, {
    effects: effectsOn,
    bonus: {
      assignment,
      hintsPerMove: famous,
      onSolved: ({ correctMoveCount, wrongMoveCount, hintCount }) => send({ correctMoveCount, wrongMoveCount, hintCount }, setAnswer),
    },
  });
  const events = effectsOn ? player.events : null;
  useEffectHaptics(events);

  // The result waits for the board's celebration.
  const celebrating = player.status === "celebrating";
  useEffect(() => {
    if (answer && !celebrating) onDone(answer);
  }, [answer, celebrating]);

  const engine = player.engine;
  const side = engine?.playerSide ?? "w";
  const orientation = side === "w" ? "white" : "black";
  const solved = engine?.phase === "solved";
  const solvedFen = solved ? engine.fen : null;
  const mate = useMemo(() => (solvedFen ? matedKing(solvedFen) !== null : false), [solvedFen]);
  const watch = useMemo(
    () => ({
      correct: engine?.correctMoveCount ?? 0,
      wrong: engine?.wrongMoveCount ?? 0,
      hints: engine?.hintCount ?? 0,
      solved,
      mate,
      waiting: player.interactive,
    }),
    [engine?.correctMoveCount, engine?.wrongMoveCount, engine?.hintCount, solved, mate, player.interactive],
  );

  const status = ((): MentorStatus => {
    if (player.status === "error") return { text: t("bonus.loadError"), tone: "wrong" };
    if (!engine) return { text: t("puzzle.status.loading"), tone: "plain" };
    if (solved) return { text: t(player.lastFeedback === "alternative" ? "puzzle.status.alternative" : "puzzle.status.solved"), tone: "correct" };
    if (engine.phase !== "player") return { text: t("puzzle.status.opponent"), tone: "plain" };
    if (player.lastFeedback === "wrong") return { text: t("puzzle.status.wrong"), tone: "wrong" };
    if (player.lastFeedback === "correct") return { text: t("puzzle.status.correct"), tone: "correct" };
    return { text: t(`puzzle.toPlay.${side}`), tone: "plain" };
  })();

  return (
    <GameLayout
      boardSize={size}
      status={status}
      watch={watch}
      events={events}
      stage={(framed) => (
        <BoardStage
          events={events}
          boardSize={size}
          orientation={orientation}
          frame={BOARD_FRAME}
          onSkip={celebrating ? player.skipCelebration : undefined}
          skipLabel={t("puzzle.effects.skip")}
          style={styles.stage}
        >
          {framed}
        </BoardStage>
      )}
      board={
        engine ? (
          <View onLayout={player.onBoardReady}>
            <GalleryBoard
              ref={player.boardRef}
              fen={start.start_fen}
              orientation={orientation}
              size={size}
              interactive={player.interactive}
              marks={player.marks}
              coordinates={coordinates}
              cornerRadius={BOARD_RADIUS}
              underlay={events ? <BoardUnderEffects events={events} squareSize={size / 8} orientation={orientation} /> : null}
              overlay={events ? <BoardOverEffects events={events} squareSize={size / 8} orientation={orientation} /> : null}
              onMove={player.onMove}
            />
          </View>
        ) : (
          <View style={[styles.placeholder, { width: size, height: size }]}>
            <ActivityIndicator color={puzzleColors.text} />
          </View>
        )
      }
    >
      {failed ? (
        <SendFailed onRetry={retry} />
      ) : (
        <>
          {famous && info.game ? <GamePlayers game={info.game} side={side} /> : null}
          <View style={styles.meta}>
            <AppText style={styles.moves}>{t("puzzle.moves", { found: player.movesFound, total: player.movesTotal })}</AppText>
            {famous && !wonBefore ? (
              <AppText style={styles.moves}>{t("bonus.prizeNow", { count: prizeAfterHints(info.reward, engine?.hintCount ?? 0) })}</AppText>
            ) : null}
          </View>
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
            pressSound={false}
          />
        </>
      )}
    </GameLayout>
  );
}

const styles = StyleSheet.create({
  stage: { zIndex: 1 },
  placeholder: { alignItems: "center", justifyContent: "center" },
  meta: { flexDirection: "row", justifyContent: "center", gap: spacing.lg },
  moves: { textAlign: "center", color: puzzleColors.meta },
});
