import { useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { StyleSheet, View } from "react-native";

import { useSubmitOpeningTest } from "@/api/bonus";
import type { OpeningStart, OpeningVerdict } from "@/api/types";
import { MoveGameLayout } from "@/features/bonus/games/move-game-layout";
import { MovesFound, SendFailed, useSender } from "@/features/bonus/games/parts";
import { EMPTY_LOG, isHalf, logHint, logMove } from "@/features/bonus/games/test-log";
import type { BonusGameProps } from "@/features/bonus/games/types";
import { createPuzzle } from "@/features/puzzle/engine/puzzle-engine";
import type { MentorStatus } from "@/features/puzzle/mentor/mentor";
import { PuzzleButton } from "@/features/puzzle/puzzle-ui";
import { useLinePlayer } from "@/features/puzzle/use-line-player";
import { useBoardEffects } from "@/features/settings/board-effects-setting";

/**
 * An opening's test: the whole of it from memory, nothing explained. A wrong move is taken back and
 * tried again. The server gets every move tried and works out the accuracy.
 */
export function OpeningTest({ start, onDone }: Pick<BonusGameProps<OpeningStart>, "start" | "onDone">) {
  const { t } = useTranslation();
  const effectsOn = useBoardEffects();
  const [log, setLogState] = useState(EMPTY_LOG);
  /** The same log for the end of the line, which can come before a render. */
  const logRef = useRef(log);
  const setLog = (next: typeof log) => {
    logRef.current = next;
    setLogState(next);
  };

  const [verdict, setVerdict] = useState<OpeningVerdict | null>(null);
  const { send, sending, failed, retry } = useSender(useSubmitOpeningTest(start.attempt_id), setVerdict);
  const player = useLinePlayer({
    effects: effectsOn,
    onPlayed: (wrong, move) => setLog(logMove(logRef.current, move, !wrong)),
    onHint: () => setLog(logHint(logRef.current)),
    onSolved: () => send({ moves: [...logRef.current.moves], hinted: [...logRef.current.hinted] }),
  });
  const [line] = useState(() =>
    createPuzzle({
      startFen: start.start_fen,
      setupMove: start.first_ply === 1 ? start.moves[0]! : null,
      moves: start.moves.slice(start.first_ply),
      maxHints: Infinity,
    }),
  );
  useEffect(() => player.begin(line), []);

  // The result waits for the last move's celebration.
  useEffect(() => {
    if (verdict && !player.celebrating) onDone(verdict);
  }, [verdict, player.celebrating]);

  const solved = player.engine?.phase === "solved";
  const status = ((): MentorStatus => {
    if (solved) return { text: t(sending ? "puzzle.status.saving" : "puzzle.status.solved"), tone: "correct" };
    if (player.lastFeedback === "wrong") return { text: t("puzzle.status.wrong"), tone: "wrong" };
    if (player.lastFeedback === "correct") return { text: t("puzzle.status.correct"), tone: "correct" };
    return { text: t("bonus.opening.ask"), tone: "plain" };
  })();
  const hints = player.engine?.hintCount ?? 0;
  const wrong = player.engine?.wrongMoveCount ?? 0;
  const watch = useMemo(
    () => ({ correct: player.movesFound, wrong, hints, solved, mate: false, waiting: player.interactive }),
    [player.movesFound, wrong, hints, solved, player.interactive],
  );

  return (
    <MoveGameLayout
      boardRef={player.boardRef}
      fen={start.start_fen}
      side={line.playerSide}
      interactive={player.interactive}
      marks={player.marks}
      onMove={player.onMove}
      events={effectsOn ? player.events : null}
      status={status}
      watch={watch}
    >
      {failed ? (
        <SendFailed onRetry={retry} />
      ) : (
        <>
          <View style={styles.found}>
            <MovesFound found={player.movesFound} total={player.movesTotal} />
          </View>
          <PuzzleButton
            title={t("puzzle.hint")}
            // What it costs, until this move is worth no more anyway.
            note={isHalf(log) ? undefined : t("bonus.opening.half")}
            disabled={!player.canHint}
            pressSound={false}
            onPress={player.hint}
          />
        </>
      )}
    </MoveGameLayout>
  );
}

const styles = StyleSheet.create({ found: { alignItems: "center" } });
