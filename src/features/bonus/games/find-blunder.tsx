import { Chess, type Square } from "chess.js";
import { useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { StyleSheet, View } from "react-native";

import { useSubmitBlunderGuess } from "@/api/bonus";
import type { BlunderVerdict, FindBlunderStart } from "@/api/types";
import { GameLayout, Lives, SendFailed, useBonusBoardSize, useSender } from "@/features/bonus/games/parts";
import { SquareBoard } from "@/features/bonus/games/square-board";
import type { BonusGameProps } from "@/features/bonus/games/types";
import { useBoardScript, wait } from "@/features/bonus/games/use-board-script";
import { applyMove } from "@/features/puzzle/board/board-rules";
import type { BoardMark, GalleryBoardHandle } from "@/features/puzzle/board/gallery-board";
import { moveSound } from "@/features/puzzle/board/move-sound";
import { useBoardFeedback } from "@/features/puzzle/board/use-board-feedback";
import type { MentorStatus } from "@/features/puzzle/mentor/mentor";

/** The blundered piece is shown this long before the moves that punish it… */
const BEFORE_PUNISHMENT_MS = 1100;
const BETWEEN_MOVES_MS = 600;
/** …and the board this long after them. */
const AFTER_PUNISHMENT_MS = 1400;

/**
 * Find the blunder: the position right after the opponent's mistake; which piece made it? The board does
 * not show the last move, as that would tell. The server judges each guess; at the end the moves that
 * punish the mistake are played.
 */
export function FindBlunderGame({ start, onDone }: BonusGameProps<FindBlunderStart>) {
  const { t } = useTranslation();
  const size = useBonusBoardSize();
  const feedback = useBoardFeedback();
  const script = useBoardScript();
  const boardRef = useRef<GalleryBoardHandle>(null);
  // The player is the side to move: the one the mistake was made against.
  const position = useMemo(() => new Chess(start.start_fen), [start.start_fen]);
  const side = position.turn();

  const [wrong, setWrong] = useState(start.wrong_squares as Square[]);
  /** The last tap was not on an opponent's piece. */
  const [astray, setAstray] = useState(false);
  const [verdict, setVerdict] = useState<BlunderVerdict | null>(null);
  const [punishing, setPunishing] = useState(false);

  const punish = (moves: string[], over: BlunderVerdict) =>
    script.start(async (step) => {
      await step(wait(BEFORE_PUNISHMENT_MS));
      setPunishing(true);
      let fen = start.start_fen;
      for (const move of moves) {
        await step(boardRef.current!.playMove(move));
        feedback.opponentMoved(moveSound(fen, move));
        fen = applyMove(fen, move)?.fen ?? fen;
        await step(wait(BETWEEN_MOVES_MS));
      }
      await step(wait(AFTER_PUNISHMENT_MS));
      onDone(over);
    });

  const { send, sending, failed, retry } = useSender(useSubmitBlunderGuess(start.attempt_id), (answer) => {
    setWrong(answer.wrong_squares as Square[]);
    if (answer.status === "won") feedback.solved();
    else feedback.wrong();
    if (!answer.solution) return;
    setVerdict(answer);
    punish(answer.solution.moves, answer);
  });

  const onSquare = (square: Square) => {
    if (wrong.includes(square)) return;
    // Only an opponent's piece can be the answer: any other tap costs nothing.
    const piece = position.get(square);
    const suspect = piece !== undefined && piece.color !== side;
    setAstray(!suspect);
    if (suspect) send(square);
  };

  const status = ((): MentorStatus => {
    if (verdict) return verdict.status === "won" ? { text: t("bonus.blunder.won"), tone: "correct" } : { text: t("bonus.blunder.lost"), tone: "wrong" };
    if (sending) return { text: t("bonus.blunder.checking"), tone: "plain" };
    if (astray) return { text: t("bonus.blunder.astray"), tone: "plain" };
    if (wrong.length > 0) return { text: t("bonus.blunder.wrong", { count: start.guesses - wrong.length }), tone: "wrong" };
    return { text: t("bonus.blunder.ask"), tone: "plain" };
  })();
  const watch = useMemo(
    () => ({ correct: 0, wrong: wrong.length, hints: 0, solved: verdict?.status === "won", mate: false, waiting: !verdict && !sending }),
    [verdict, sending, wrong.length],
  );
  const marks = useMemo((): BoardMark[] => {
    // The punishment plays with the board's own last-move colours.
    if (punishing) return [];
    const misses = wrong.map((square): BoardMark => ({ square, tone: "wrong" }));
    return verdict?.solution ? [{ square: verdict.solution.square as Square, tone: "correct" }, ...misses] : misses;
  }, [punishing, verdict, wrong]);

  return (
    <GameLayout
      boardSize={size}
      status={status}
      watch={watch}
      board={
        <SquareBoard
          ref={boardRef}
          fen={start.start_fen}
          orientation={side === "w" ? "white" : "black"}
          size={size}
          marks={marks}
          enabled={!verdict && !sending && !failed}
          onSquare={onSquare}
        />
      }
    >
      {failed ? (
        <SendFailed onRetry={retry} />
      ) : (
        <View style={styles.lives}>
          <Lives left={start.guesses - wrong.length} total={start.guesses} />
        </View>
      )}
    </GameLayout>
  );
}

const styles = StyleSheet.create({ lives: { alignItems: "center" } });
