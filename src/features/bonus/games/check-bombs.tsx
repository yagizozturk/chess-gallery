import type { Square } from "chess.js";
import { useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { StyleSheet, View } from "react-native";
import { useReducedMotion } from "react-native-reanimated";

import type { BonusAnswer } from "@/api/types";
import { AppText } from "@/components/app-text";
import { BombArt } from "@/features/bonus/bonus-art";
import { blastTotal } from "@/features/bonus/blast";
import { formatCountdown } from "@/features/bonus/boost";
import { checkSquares } from "@/features/bonus/check-squares";
import { BlastShake, Bomb } from "@/features/bonus/games/bomb";
import { GameLayout, Lives, SendFailed, useBonusAnswer, useBonusBoardSize } from "@/features/bonus/games/parts";
import { OnSquare, SquareBoard } from "@/features/bonus/games/square-board";
import type { BonusGameProps } from "@/features/bonus/games/types";
import { type SquareHunt, startHunt, tappedSquares, tapSquare, timeUp } from "@/features/bonus/square-hunt";
import type { BoardMark } from "@/features/puzzle/board/gallery-board";
import { useBoardFeedback } from "@/features/puzzle/board/use-board-feedback";
import type { MentorStatus } from "@/features/puzzle/mentor/mentor";
import { bonusColors, colors, playFonts, spacing } from "@/theme";

const TICK_MS = 100;
/** The timer turns red for the last seconds. */
const LOW_MS = 3_000;

/**
 * Check Bombs: a bomb on every square a check can land on, before the time is up; three misses end it.
 * Then the bombs go off, won or lost. The app answers each tap at once from its own list of checks; the server judges the squares at the end.
 */
export function CheckBombsGame({ start, onDone }: BonusGameProps) {
  const { t } = useTranslation();
  const size = useBonusBoardSize();
  const squareSize = size / 8;
  const side = start.start_fen.split(" ")[1] === "b" ? "b" : "w";
  const orientation = side === "w" ? "white" : "black";
  const limitMs = (start.time_limit_seconds ?? 10) * 1000;
  const [deadline] = useState(() => Date.now() + limitMs);
  const [left, setLeft] = useState(limitMs);
  const [hunt, setHunt] = useState(() => startHunt(checkSquares(start.start_fen), start.max_wrong ?? 3));
  const huntRef = useRef(hunt);
  const [last, setLast] = useState<"right" | "wrong" | null>(null);
  const feedback = useBoardFeedback();
  const { send, retry, failed } = useBonusAnswer(start.attempt_id);
  const [answer, setAnswer] = useState<BonusAnswer | null>(null);
  const [rested, setRested] = useState(false);
  const reduceMotion = useReducedMotion();

  const update = (next: SquareHunt) => {
    huntRef.current = next;
    setHunt(next);
  };

  const over = hunt.status !== "playing";
  useEffect(() => {
    if (over) return;
    const timer = setInterval(() => {
      const ms = Math.max(0, deadline - Date.now());
      setLeft(ms);
      if (ms === 0 && huntRef.current.status === "playing") {
        feedback.wrong();
        update(timeUp(huntRef.current));
      }
    }, TICK_MS);
    return () => clearInterval(timer);
  }, [deadline, feedback, over]);

  // The end: the squares to the server, and the bombs go off.
  useEffect(() => {
    if (!over) return;
    send({ squares: tappedSquares(huntRef.current) }, setAnswer);
    const timer = setTimeout(() => setRested(true), blastTotal(huntRef.current.found.length, reduceMotion));
    return () => clearTimeout(timer);
  }, [over, send, reduceMotion]);
  useEffect(() => {
    if (answer && rested) onDone(answer);
  }, [answer, rested]);

  const onSquare = (square: Square) => {
    // A tap can beat the timer's next tick.
    if (Date.now() >= deadline) return;
    const { hunt: next, outcome } = tapSquare(huntRef.current, square);
    if (outcome === "ignored") return;
    update(next);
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
  const marks: BoardMark[] = hunt.wrong.map((square) => ({ square, tone: "wrong" }));
  const low = left <= LOW_MS;

  return (
    <GameLayout
      boardSize={size}
      status={status}
      watch={watch}
      stage={(framed) => <BlastShake blasts={over ? hunt.found.length : 0}>{framed}</BlastShake>}
      board={
        <SquareBoard
          fen={start.start_fen}
          orientation={orientation}
          size={size}
          marks={marks}
          enabled={!over}
          onSquare={onSquare}
          overlay={hunt.found.map((square, i) => (
            <OnSquare key={square} square={square} orientation={orientation} squareSize={squareSize}>
              <Bomb size={squareSize * 0.82} blast={over ? i : null} />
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
            <View
              style={styles.count}
              accessible
              accessibilityLabel={t("bonus.foundA11y", { found: hunt.found.length, total: hunt.answers.length })}
            >
              <BombArt size={30} />
              <AppText style={styles.number}>{t("bonus.found", { found: hunt.found.length, total: hunt.answers.length })}</AppText>
            </View>
            <AppText style={[styles.number, { color: low ? bonusColors.timerLow : bonusColors.timer }]} accessibilityRole="timer">
              {formatCountdown(left)}
            </AppText>
            <Lives left={hunt.maxWrong - hunt.wrong.length} total={hunt.maxWrong} />
          </View>
          <View style={styles.track}>
            <View style={[styles.fill, { width: `${(left / limitMs) * 100}%`, backgroundColor: low ? bonusColors.timerLow : bonusColors.timer }]} />
          </View>
        </>
      )}
    </GameLayout>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  count: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  number: { fontFamily: playFonts.heading, fontSize: 24, lineHeight: 30, color: colors.text, fontVariant: ["tabular-nums"] },
  track: { height: 12, borderRadius: 6, backgroundColor: colors.surfaceSunken, overflow: "hidden" },
  fill: { height: "100%", borderRadius: 6 },
});
