import { useEffect, useMemo, useRef } from "react";
import { useTranslation } from "react-i18next";
import { StyleSheet, View } from "react-native";

import type { OpeningStart } from "@/api/types";
import { AppText } from "@/components/app-text";
import { MoveGameLayout } from "@/features/bonus/games/move-game-layout";
import { MovesFound } from "@/features/bonus/games/parts";
import { useLesson } from "@/features/bonus/games/use-lesson";
import type { GalleryBoardHandle } from "@/features/puzzle/board/gallery-board";
import { PuzzleButton } from "@/features/puzzle/puzzle-ui";
import { playFonts, spacing } from "@/theme";

/**
 * An opening's lesson: the Master plays a move and says why, the player plays the same one, then the
 * other side answers. No points and no prize, so a wrong move or a hint costs nothing.
 */
export function OpeningLesson({ start, onDone }: { start: OpeningStart; onDone: () => void }) {
  const { t } = useTranslation();
  const boardRef = useRef<GalleryBoardHandle>(null);
  const { step, busy, marks, missed, onMove, hint, next } = useLesson(start, boardRef);
  const side = start.first_ply === 0 ? "w" : "b";
  const other = side === "w" ? "b" : "w";
  const over = step.phase === "done";
  useEffect(() => {
    if (over) onDone();
  }, [over]);

  const total = (start.moves.length - start.first_ply + 1) / 2;
  const played = Math.min(total, Math.floor((step.ply - start.first_ply + 1) / 2));
  const playing = step.phase === "repeat" && !busy;
  const task = {
    show: t("bonus.opening.watch"),
    repeat: t("bonus.opening.repeat"),
    answer: t(`bonus.opening.answer.${other}`),
    done: "",
  }[step.phase];
  const watch = useMemo(
    () => ({ correct: played, wrong: missed, hints: 0, solved: false, mate: false, waiting: playing }),
    [played, missed, playing],
  );

  return (
    <MoveGameLayout
      boardRef={boardRef}
      fen={start.start_fen}
      side={side}
      interactive={playing}
      marks={marks}
      onMove={onMove}
      // A lesson, not a game: the board effects wait for the test.
      events={null}
      status={{ text: start.comments[step.ply] ?? "", tone: "plain", long: true }}
      watch={watch}
    >
      <View style={styles.row}>
        <AppText style={styles.task} accessibilityLiveRegion="polite">
          {task}
        </AppText>
        <MovesFound found={played} total={total} />
      </View>
      <View style={styles.row}>
        <View style={styles.button}>
          <PuzzleButton title={t("puzzle.hint")} disabled={!playing} pressSound={false} onPress={hint} />
        </View>
        {step.phase === "answer" ? (
          <View style={styles.button}>
            <PuzzleButton title={t("bonus.opening.next")} disabled={busy} onPress={next} />
          </View>
        ) : null}
      </View>
    </MoveGameLayout>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  task: { flex: 1, fontFamily: playFonts.bodyBold, fontSize: 18, lineHeight: 24 },
  button: { flex: 1 },
});
