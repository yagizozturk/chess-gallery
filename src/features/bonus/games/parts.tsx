import type { ReactNode } from "react";
import { SymbolView } from "expo-symbols";
import { useCallback, useRef } from "react";
import { useTranslation } from "react-i18next";
import { StyleSheet, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useSubmitBonusAnswer } from "@/api/bonus";
import type { BonusAnswer, BonusAnswerInput } from "@/api/types";
import { AppText } from "@/components/app-text";
import type { BoardEvents } from "@/features/puzzle/board/effects/events";
import { useBoardSize } from "@/features/puzzle/board/use-board-size";
import type { MasterWatch } from "@/features/puzzle/mentor/master-cues";
import { Mentor, type MentorStatus } from "@/features/puzzle/mentor/mentor";
import { PuzzleButton } from "@/features/puzzle/puzzle-ui";
import { useBoardTheme } from "@/features/settings/board-theme-setting";
import { bonusColors, puzzleColors, spacing } from "@/theme";

// What the bonus games share on the screen (specs/034-bonus-games): the Master over a framed board, as on
// the puzzle screen, a row under it, the lives, and the answer's way to the server.

const FRAME = 5;
const FRAME_EDGE = 9;
export const BOARD_RADIUS = 10;
/** Everything above and below the board, so it shrinks on short screens. */
const AROUND_BOARD = 370;

export function useBonusBoardSize(): number {
  const { height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  return useBoardSize({ horizontalPadding: spacing.lg + FRAME, maxHeight: height - insets.top - insets.bottom - AROUND_BOARD });
}

type GameLayoutProps = {
  boardSize: number;
  status: MentorStatus;
  watch: MasterWatch;
  events?: BoardEvents | null;
  board: ReactNode;
  /** Wraps the framed board (the effects' stage). */
  stage?: (framed: ReactNode) => ReactNode;
  /** Under the board. */
  children?: ReactNode;
};

export function GameLayout({ boardSize, status, watch, events = null, board, stage, children }: GameLayoutProps) {
  const theme = useBoardTheme();
  const width = boardSize + FRAME * 2;
  const framed = <View style={[styles.frame, { backgroundColor: theme.frame, borderBottomColor: theme.frameEdge }]}>{board}</View>;
  return (
    <View style={styles.body}>
      <View style={styles.mentor}>
        <Mentor events={events} status={status} watch={watch} width={width} />
      </View>
      {stage ? stage(framed) : framed}
      <View style={[styles.below, { width }]}>{children}</View>
    </View>
  );
}

export { FRAME as BOARD_FRAME };

/** The chances left, as hearts. */
export function Lives({ left, total }: { left: number; total: number }) {
  const { t } = useTranslation();
  return (
    <View style={styles.lives} accessible accessibilityLabel={t("bonus.livesA11y", { count: left })}>
      {Array.from({ length: total }, (_, i) => (
        <SymbolView
          key={i}
          name={{ ios: "heart.fill", android: "favorite" }}
          size={24}
          tintColor={i < left ? bonusColors.life : bonusColors.lifeLost}
        />
      ))}
    </View>
  );
}

/** Sends an answer; when it cannot be sent, `failed` and `retry` (the same answer: it is judged once). */
export function useBonusAnswer(attemptId: string) {
  const { mutate, isPending, isPaused, isError } = useSubmitBonusAnswer(attemptId);
  const last = useRef<{ input: BonusAnswerInput; onAnswer: (answer: BonusAnswer) => void } | null>(null);
  const send = useCallback(
    (input: BonusAnswerInput, onAnswer: (answer: BonusAnswer) => void) => {
      last.current = { input, onAnswer };
      mutate(input, { onSuccess: onAnswer });
    },
    [mutate],
  );
  const retry = useCallback(() => {
    if (last.current) send(last.current.input, last.current.onAnswer);
  }, [send]);
  // Paused: the connection went (React Query sends it when it is back; a retry does no harm).
  return { send, retry, sending: isPending, failed: isError || isPaused };
}

export function SendFailed({ onRetry }: { onRetry: () => void }) {
  const { t } = useTranslation();
  return (
    <View style={styles.failed}>
      <AppText style={styles.failedText}>{t("puzzle.saveError")}</AppText>
      <PuzzleButton title={t("common.retry")} onPress={onRetry} />
    </View>
  );
}

const styles = StyleSheet.create({
  body: { flex: 1, alignItems: "center", gap: spacing.md },
  // The Master's hands rest on the board's frame, over it.
  mentor: { zIndex: 2, marginBottom: -spacing.md },
  frame: { padding: FRAME, borderRadius: BOARD_RADIUS + FRAME, borderBottomWidth: FRAME_EDGE },
  below: { flex: 1, justifyContent: "center", gap: spacing.md, paddingBottom: spacing.sm },
  lives: { flexDirection: "row", gap: 4 },
  failed: { gap: spacing.sm },
  failedText: { color: puzzleColors.wrong, textAlign: "center" },
});
