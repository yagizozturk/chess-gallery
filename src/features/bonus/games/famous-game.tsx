import type { Square } from "chess.js";
import { Image, type ImageSource } from "expo-image";
import { useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { StyleSheet, View } from "react-native";

import { useSubmitFamousMove, useTakeFamousHint } from "@/api/bonus";
import type { FamousGameDetails, FamousGameStart, FamousMoveVerdict } from "@/api/types";
import { AppText } from "@/components/app-text";
import { GamePlayers } from "@/features/bonus/games/game-players";
import { MoveGameLayout } from "@/features/bonus/games/move-game-layout";
import { LookButtons, SendFailed, useSender } from "@/features/bonus/games/parts";
import { addMoves, isAtLatest, isAtStart, lookFurther, shownAt, startTimeline } from "@/features/bonus/games/timeline";
import type { BonusGameProps } from "@/features/bonus/games/types";
import { useBoardScript, wait } from "@/features/bonus/games/use-board-script";
import { useWatch } from "@/features/bonus/games/use-watch";
import { matedKing } from "@/features/puzzle/board/board-rules";
import { createBoardEvents } from "@/features/puzzle/board/effects/events";
import { createPuzzleEffects } from "@/features/puzzle/board/effects/puzzle-effects";
import { CELEBRATION_MS } from "@/features/puzzle/board/effects/timing";
import type { BoardMark, BoardMove, GalleryBoardHandle } from "@/features/puzzle/board/gallery-board";
import { moveSound } from "@/features/puzzle/board/move-sound";
import { useBoardFeedback } from "@/features/puzzle/board/use-board-feedback";
import { parseUci, type Uci } from "@/features/puzzle/engine/uci";
import type { MentorStatus } from "@/features/puzzle/mentor/mentor";
import { PuzzleButton } from "@/features/puzzle/puzzle-ui";
import { REPLY_DELAY_MS, WRONG_MOVE_MS } from "@/features/puzzle/use-line-player";
import { useBoardEffects } from "@/features/settings/board-effects-setting";
import { colors, playFonts, spacing } from "@/theme";

const BRUSH: ImageSource = require("../../../../assets/icons/icon-art-pen.png");

type Tried = { move: BoardMove; at: number };

/**
 * A famous game: it plays by itself up to the question ("Now you are Morphy"), then the player finds the
 * rest. The app has only the moves on the board: the server judges each move and answers with the reply.
 * The player can look back through the moves, never past the latest one; once won, through the whole game.
 */
export function FamousGame({ start, game, onDone }: Omit<BonusGameProps<FamousGameStart>, "info" | "again"> & { game: FamousGameDetails }) {
  const { t } = useTranslation();
  const side = start.first_ply % 2 === 0 ? "w" : "b";
  const name = side === "w" ? game.white_short : game.black_short;

  // Left and come back to: straight to where the player was.
  const resumed = start.moves.length > start.first_ply || start.hint !== null;
  const [timeline, setTimeline] = useState(() => addMoves(startTimeline(start.start_fen), start.moves));
  const [firstFen] = useState(() => shownAt(timeline, resumed ? timeline.moves.length : 0).fen);
  const boardRef = useRef<GalleryBoardHandle>(null);
  const script = useBoardScript();

  const effectsOn = useBoardEffects();
  const [stream] = useState(createBoardEvents);
  const [effects] = useState(() => createPuzzleEffects(stream));
  const feedback = useBoardFeedback({ moveHaptics: !effectsOn });

  const [{ hint, coins }, setHelp] = useState({ hint: start.hint, coins: start.coins });
  const [hints, setHints] = useState(0);
  const [wrong, setWrong] = useState(0);
  const [marks, setMarks] = useState<BoardMark[]>([]);
  const [last, setLast] = useState<"right" | "wrong" | null>(null);
  /** A move waits for its verdict, or for the reply. */
  const [busy, setBusy] = useState(false);
  const [won, setWon] = useState<FamousMoveVerdict | null>(null);
  const tried = useRef<Tried | null>(null);

  const watch = useWatch({
    boardRef,
    onMove: (ply) => feedback.opponentMoved(moveSound(timeline.fens[ply]!, timeline.moves[ply]!)),
  });
  useEffect(() => {
    if (!resumed) watch.start(timeline);
    // Once, when the game opens.
  }, []);

  const found = Math.floor((timeline.moves.length - start.first_ply + 1) / 2);

  const onVerdict = (verdict: FamousMoveVerdict, { move: uci }: { move: Uci }) =>
    script.start(async (step) => {
      const { move, at } = tried.current!;
      // The piece may still be on its way.
      await step(wait(Math.max(0, at + move.slideMs - Date.now())));
      const landed = { ...move, slideMs: 0 };

      if (!verdict.right) {
        feedback.wrong();
        if (effectsOn) effects.wrongMove(landed);
        setLast("wrong");
        setWrong((count) => count + 1);
        setMarks([move.from, move.to].map((square) => ({ square, tone: "wrong" })));
        await step(wait(WRONG_MOVE_MS));
        const { fen, lastMove } = shownAt(timeline);
        boardRef.current?.reset(fen, { lastMove, slideBack: { from: move.from, to: move.to } });
        setMarks([]);
        setBusy(false);
        return;
      }

      const over = verdict.status === "won";
      if (effectsOn) effects.playerMove(landed, over);
      if (over) feedback.solved();
      else feedback.correct(moveSound(move.fenBefore, uci));
      setLast("right");
      setHelp((help) => ({ ...help, hint: null }));
      setMarks([{ square: move.to, tone: "correct" }]);
      const played = addMoves(timeline, [uci]);
      setTimeline(played);
      if (over) {
        if (effectsOn) await step(wait(CELEBRATION_MS));
        setMarks([]);
        setWon(verdict);
        return;
      }

      await step(wait(REPLY_DELAY_MS));
      const reply = verdict.reply!;
      const { fen } = shownAt(played);
      if (effectsOn) effects.opponentMove(fen, reply);
      await step(boardRef.current!.playMove(reply));
      feedback.opponentMoved(moveSound(fen, reply));
      setTimeline(addMoves(played, [reply]));
      setMarks([]);
      setBusy(false);
    });
  const answer = useSender(useSubmitFamousMove(start.attempt_id), onVerdict);

  const hintLevel = hint?.level ?? 0;
  const takeHint = useSender(useTakeFamousHint(start.attempt_id), (help) => {
    setHelp(help);
    setHints((count) => count + 1);
    feedback.hint();
  });

  const latest = isAtLatest(timeline);
  const failed = answer.failed || takeHint.failed;
  const free = !watch.watching && !busy && !failed;
  const playing = free && !won && latest && !takeHint.sending;

  const onMove = (move: BoardMove) => {
    tried.current = { move, at: Date.now() };
    setBusy(true);
    setLast(null);
    answer.send({ ply: timeline.moves.length, move: move.uci });
  };

  const look = (by: -1 | 1) => {
    const next = lookFurther(timeline, by);
    if (next === timeline) return;
    if (by === 1) {
      const move = timeline.moves[timeline.at]!;
      void boardRef.current?.playMove(move);
      feedback.opponentMoved(moveSound(timeline.fens[timeline.at]!, move));
    } else {
      const { from, to } = parseUci(timeline.moves[next.at]!);
      const { fen, lastMove } = shownAt(next);
      boardRef.current?.reset(fen, { lastMove, slideBack: { from, to } });
    }
    setLast(null);
    setTimeline(next);
  };

  const status = ((): MentorStatus => {
    if (watch.watching) return { text: t("bonus.famous.watching"), tone: "plain" };
    if (won) return { text: t("bonus.famous.won", { name }), tone: "correct" };
    if (!latest) return { text: t("bonus.famous.looking"), tone: "plain" };
    if (last === "right") return { text: t("bonus.famous.right"), tone: "correct" };
    if (last === "wrong") return { text: t("bonus.famous.wrong", { name }), tone: "wrong" };
    return { text: t("bonus.famous.now", { name }), tone: "plain" };
  })();
  const solved = won !== null || found === start.moves_to_find;
  const watched = useMemo(
    () => ({ correct: found, wrong, hints, solved, mate: solved && matedKing(timeline.fens.at(-1)!) !== null, waiting: playing }),
    [found, wrong, hints, solved, playing, timeline.fens],
  );

  const hintMarks: BoardMark[] = [];
  if (hint && latest && !busy) {
    hintMarks.push({ square: hint.from as Square, tone: "hint" });
    if (hint.to) hintMarks.push({ square: hint.to as Square, tone: "hintTarget" });
  }

  return (
    <MoveGameLayout
      boardRef={boardRef}
      fen={firstFen}
      side={side}
      interactive={playing}
      marks={[...marks, ...hintMarks]}
      onMove={onMove}
      events={effectsOn ? stream : null}
      status={status}
      watch={watched}
    >
      <View style={styles.row}>
        <GamePlayers game={game} side={side} />
        <View style={styles.numbers}>
          <AppText style={styles.moves}>{t("puzzle.moves", { found, total: start.moves_to_find })}</AppText>
          {coins === null ? null : (
            <View style={styles.prize} accessible accessibilityLabel={`${t("bonus.prize")}: ${t("common.coins", { count: coins })}`}>
              <Image source={BRUSH} style={styles.brush} contentFit="contain" />
              <AppText style={styles.coins}>{coins}</AppText>
            </View>
          )}
        </View>
      </View>
      {failed ? (
        <SendFailed onRetry={answer.failed ? answer.retry : takeHint.retry} />
      ) : watch.watching ? (
        <PuzzleButton title={t("bonus.famous.skipWatch")} onPress={() => watch.skip(timeline)} />
      ) : (
        <View style={styles.row}>
          <LookButtons back={free && !isAtStart(timeline)} forward={free && !latest} onLook={look} />
          <View style={styles.main}>
            {won ? (
              <PuzzleButton title={t("bonus.continue")} onPress={() => onDone(won)} />
            ) : (
              <PuzzleButton
                title={t("puzzle.hint")}
                note={t("puzzle.hintsLeft", { count: start.hints_per_move - hintLevel })}
                disabled={!playing || hintLevel >= start.hints_per_move}
                pressSound={false}
                onPress={() => takeHint.send(hintLevel + 1)}
              />
            )}
          </View>
        </View>
      )}
    </MoveGameLayout>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  main: { flex: 1 },
  numbers: { alignItems: "flex-end", gap: 2 },
  moves: { fontFamily: playFonts.bodyBold, fontSize: 15, lineHeight: 20, color: colors.textMuted },
  prize: { flexDirection: "row", alignItems: "center", gap: 4 },
  brush: { width: 20, height: 20 },
  coins: { fontFamily: playFonts.heading, fontSize: 19, lineHeight: 24, color: colors.text, fontVariant: ["tabular-nums"] },
});
