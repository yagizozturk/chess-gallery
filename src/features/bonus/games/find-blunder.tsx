import { Chess, type Square } from "chess.js";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { StyleSheet, View } from "react-native";

import type { BonusAnswer } from "@/api/types";
import { GameLayout, Lives, SendFailed, useBonusAnswer, useBonusBoardSize } from "@/features/bonus/games/parts";
import { SquareBoard } from "@/features/bonus/games/square-board";
import type { BonusGameProps } from "@/features/bonus/games/types";
import type { BoardMark, GalleryBoardHandle } from "@/features/puzzle/board/gallery-board";
import { moveSound } from "@/features/puzzle/board/move-sound";
import { useBoardFeedback } from "@/features/puzzle/board/use-board-feedback";
import { parseMoveList, parseUci } from "@/features/puzzle/engine/uci";
import type { MentorStatus } from "@/features/puzzle/mentor/mentor";

/** The blunder is shown this long before the line that punishes it, then each move, then the result. */
const BEFORE_LINE_MS = 1100;
const BETWEEN_MOVES_MS = 550;
const AFTER_LINE_MS = 1300;

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/**
 * Find the Blunder: the position right after the opponent's mistake; which piece made it? The board shows
 * no last move (that would tell), the server judges each guess, and at the end the line that punishes the
 * mistake is played out.
 */
export function FindBlunderGame({ start, onDone }: BonusGameProps) {
  const { t } = useTranslation();
  const size = useBonusBoardSize();
  // The player is the side to move: the one the mistake was made against.
  const side = start.start_fen.split(" ")[1] === "b" ? "b" : "w";
  const orientation = side === "w" ? "white" : "black";
  const guesses = start.max_wrong ?? 2;
  const boardRef = useRef<GalleryBoardHandle>(null);
  const feedback = useBoardFeedback();
  const { send, retry, sending, failed } = useBonusAnswer(start.attempt_id);
  const [wrong, setWrong] = useState<Square[]>([]);
  const [answer, setAnswer] = useState<BonusAnswer | null>(null);
  const [playing, setPlaying] = useState(false);
  const [note, setNote] = useState<"own" | null>(null);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  /** The punishment on the board, then the result. */
  const playLine = useCallback(
    async (over: BonusAnswer) => {
      await wait(BEFORE_LINE_MS);
      if (!mounted.current) return;
      setPlaying(true);
      const chess = new Chess(start.start_fen);
      for (const uci of parseMoveList(over.solution?.moves ?? "")) {
        const sound = moveSound(chess.fen(), uci);
        const moved = await boardRef.current?.playMove(uci);
        if (!mounted.current || !moved) break;
        chess.move(parseUci(uci));
        feedback.opponentMoved(sound);
        await wait(BETWEEN_MOVES_MS);
        if (!mounted.current) return;
      }
      await wait(AFTER_LINE_MS);
      if (mounted.current) onDone(over);
    },
    [feedback, onDone, start.start_fen],
  );

  const onSquare = (square: Square) => {
    if (wrong.includes(square)) return;
    const piece = new Chess(start.start_fen).get(square);
    // Only the opponent's pieces can be the answer: another tap costs nothing.
    if (!piece || piece.color === side) {
      setNote("own");
      return;
    }
    setNote(null);
    send({ squares: [square] }, (result) => {
      if (result.status !== "won") {
        setWrong((before) => [...before, square]);
        feedback.wrong();
      } else feedback.solved();
      if (result.status === "started") return;
      setAnswer(result);
      void playLine(result);
    });
  };

  const status = ((): MentorStatus => {
    if (answer) return answer.status === "won" ? { text: t("bonus.blunder.won"), tone: "correct" } : { text: t("bonus.blunder.lost"), tone: "wrong" };
    if (sending) return { text: t("bonus.blunder.checking"), tone: "plain" };
    if (note) return { text: t("bonus.blunder.own"), tone: "plain" };
    if (wrong.length > 0) return { text: t("bonus.blunder.wrong"), tone: "wrong" };
    return { text: t("bonus.blunder.ask"), tone: "plain" };
  })();
  const watch = useMemo(
    () => ({ correct: 0, wrong: wrong.length, hints: 0, solved: answer?.status === "won", mate: false, waiting: !answer && !sending }),
    [answer, sending, wrong.length],
  );
  const marks = useMemo((): BoardMark[] => {
    // The line plays with the board's own last-move colours.
    if (playing) return [];
    const misses = wrong.map((square): BoardMark => ({ square, tone: "wrong" }));
    return answer?.solution ? [{ square: answer.solution.square as Square, tone: "correct" }, ...misses] : misses;
  }, [answer, playing, wrong]);

  return (
    <GameLayout
      boardSize={size}
      status={status}
      watch={watch}
      board={
        <SquareBoard
          ref={boardRef}
          fen={start.start_fen}
          orientation={orientation}
          size={size}
          marks={marks}
          enabled={!answer && !sending && !failed}
          onSquare={onSquare}
        />
      }
    >
      {failed ? (
        <SendFailed onRetry={retry} />
      ) : (
        <View style={styles.lives}>
          <Lives left={guesses - wrong.length} total={guesses} />
        </View>
      )}
    </GameLayout>
  );
}

const styles = StyleSheet.create({ lives: { alignItems: "center" } });
