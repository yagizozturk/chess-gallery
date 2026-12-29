import type { Square } from "chess.js";
import { useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { StyleSheet, View } from "react-native";
import { useReducedMotion } from "react-native-reanimated";

import { useSubmitCheckBombs } from "@/api/bonus";
import type { BonusVerdict, CheckBombsStart } from "@/api/types";
import { AppText } from "@/components/app-text";
import { BombArt } from "@/features/bonus/bonus-art";
import { checkSquares } from "@/features/bonus/check-squares";
import { blastTotal } from "@/features/bonus/games/blast";
import { BlastShake, Bomb } from "@/features/bonus/games/bomb";
import { Countdown } from "@/features/bonus/games/countdown";
import { GameLayout, Lives, SendFailed, useBonusBoardSize, useSender } from "@/features/bonus/games/parts";
import { OnSquare, SquareBoard } from "@/features/bonus/games/square-board";
import { missedSquares, type SquareHunt, startHunt, tappedSquares, tapSquare, timeUp } from "@/features/bonus/games/square-hunt";
import type { BonusGameProps } from "@/features/bonus/games/types";
import type { BoardMark } from "@/features/puzzle/board/gallery-board";
import { useBoardFeedback } from "@/features/puzzle/board/use-board-feedback";
import type { MentorStatus } from "@/features/puzzle/mentor/mentor";
import { useBoardEffects } from "@/features/settings/board-effects-setting";
import { colors, playFonts, spacing } from "@/theme";

/**
 * Check bombs: a bomb on every square a check can land on, before the time is up and the misses run out.
 * Then the bombs go off one after the other, won or lost; a loss shows the squares that were missed first.
 * The app answers each tap from the position's own checks; the server judges the squares at the end.
 */
export function CheckBombsGame({ start, onDone }: BonusGameProps<CheckBombsStart>) {
  const { t } = useTranslation();
  const size = useBonusBoardSize();
  const still = useReducedMotion();
  const effectsOn = useBoardEffects();
  const feedback = useBoardFeedback();
  const side = start.start_fen.split(" ")[1] === "b" ? "b" : "w";
  const orientation = side === "w" ? "white" : "black";
  const limitMs = start.time_limit_seconds * 1000;
  const [deadline] = useState(() => Date.now() + limitMs);

  const [hunt, setHuntState] = useState(() => startHunt(checkSquares(start.start_fen), start.max_wrong));
  /** The same hunt for two taps before a render. */
  const huntRef = useRef(hunt);
  const setHunt = (next: SquareHunt) => {
    huntRef.current = next;
    setHuntState(next);
  };
  const [last, setLast] = useState<"right" | "wrong" | null>(null);
  const over = hunt.status !== "playing";
  const missed = missedSquares(hunt);
  const bombs = [...hunt.found, ...missed];

  // The result waits for the server's verdict and for the last bomb.
  const [verdict, setVerdict] = useState<BonusVerdict | null>(null);
  const [quiet, setQuiet] = useState(false);
  const { send, retry, failed } = useSender(useSubmitCheckBombs(start.attempt_id), setVerdict);
  useEffect(() => {
    if (!over) return;
    send(tappedSquares(huntRef.current));
    const timer = setTimeout(() => setQuiet(true), blastTotal(bombs.length, still));
    return () => clearTimeout(timer);
    // Once, when the hunt ends.
  }, [over]);
  useEffect(() => {
    if (verdict && quiet) onDone(verdict);
  }, [verdict, quiet]);

  const onTimeUp = () => {
    if (huntRef.current.status !== "playing") return;
    feedback.wrong();
    setHunt(timeUp(huntRef.current));
  };
  const onSquare = (square: Square) => {
    // A tap can beat the clock's next tick.
    if (Date.now() >= deadline) return;
    const { hunt: next, outcome } = tapSquare(huntRef.current, square);
    if (outcome === "ignored") return;
    setHunt(next);
    setLast(outcome);
    if (outcome === "wrong") feedback.wrong();
    else if (next.status === "won") feedback.solved();
    else feedback.correct("check");
  };

  const status = ((): MentorStatus => {
    if (hunt.status === "won") return { text: t("bonus.bombs.won"), tone: "correct" };
    if (hunt.status === "lost") return { text: t(hunt.wrong.length >= hunt.maxWrong ? "bonus.bombs.lost" : "bonus.bombs.timeUp"), tone: "wrong" };
    if (last === "right") return { text: t("bonus.bombs.right"), tone: "correct" };
    if (last === "wrong") return { text: t("bonus.bombs.wrong"), tone: "wrong" };
    return { text: t(`bonus.bombs.${side}`), tone: "plain" };
  })();
  const watch = useMemo(
    () => ({ correct: hunt.found.length, wrong: hunt.wrong.length, hints: 0, solved: hunt.status === "won", mate: false, waiting: hunt.status === "playing" }),
    [hunt],
  );
  const marks = [...hunt.wrong.map((square): BoardMark => ({ square, tone: "wrong" })), ...missed.map((square): BoardMark => ({ square, tone: "hint" }))];

  return (
    <GameLayout
      boardSize={size}
      status={status}
      watch={watch}
      stage={(framed) => <BlastShake blasts={over && effectsOn ? bombs.length : 0}>{framed}</BlastShake>}
      board={
        <SquareBoard
          fen={start.start_fen}
          orientation={orientation}
          size={size}
          marks={marks}
          enabled={!over}
          onSquare={onSquare}
          overlay={bombs.map((square, i) => (
            <OnSquare key={square} square={square} orientation={orientation} squareSize={size / 8}>
              <Bomb size={(size / 8) * 0.82} blast={over ? i : null} />
            </OnSquare>
          ))}
        />
      }
    >
      {failed ? (
        <SendFailed onRetry={retry} />
      ) : (
        <>
          <View style={styles.row}>
            <View style={styles.count} accessible accessibilityLabel={t("bonus.bombs.foundA11y", { found: hunt.found.length, total: hunt.answers.length })}>
              <BombArt size={30} />
              <AppText style={styles.number}>{t("bonus.bombs.found", { found: hunt.found.length, total: hunt.answers.length })}</AppText>
            </View>
            <Lives left={hunt.maxWrong - hunt.wrong.length} total={hunt.maxWrong} />
          </View>
          <Countdown deadline={deadline} totalMs={limitMs} running={!over} onTimeUp={onTimeUp} />
        </>
      )}
    </GameLayout>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  count: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  number: { fontFamily: playFonts.heading, fontSize: 24, lineHeight: 30, color: colors.text, fontVariant: ["tabular-nums"] },
});
