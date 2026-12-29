import type { UseMutationResult } from "@tanstack/react-query";
import { SymbolView } from "expo-symbols";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { StyleSheet, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { AppText } from "@/components/app-text";
import type { BoardEvents } from "@/features/puzzle/board/effects/events";
import { useBoardSize } from "@/features/puzzle/board/use-board-size";
import type { MasterWatch } from "@/features/puzzle/mentor/master-cues";
import { Mentor, type MentorStatus } from "@/features/puzzle/mentor/mentor";
import { PuzzleButton } from "@/features/puzzle/puzzle-ui";
import { useBoardTheme } from "@/features/settings/board-theme-setting";
import { bonusColors, puzzleColors, spacing } from "@/theme";

// What the bonus games share on the screen (specs/036-bonus-games): the Master over a framed board, as on
// the puzzle screen, with the game's own row under it.

/** The board's frame, as on the puzzle screen. */
export const BOARD_FRAME = 5;
const FRAME_EDGE = 9;
export const BOARD_RADIUS = 10;
/** Everything above and below the board, so it shrinks on short screens. */
const AROUND_BOARD = 380;

export function useBonusBoardSize(): number {
  const { height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  return useBoardSize({ horizontalPadding: spacing.lg + BOARD_FRAME, maxHeight: height - insets.top - insets.bottom - AROUND_BOARD });
}

type GameLayoutProps = {
  boardSize: number;
  status: MentorStatus;
  watch: MasterWatch;
  /** The board effects' stream, for a game that has one. */
  events?: BoardEvents | null;
  board: ReactNode;
  /** What the framed board stands on, when something moves it. */
  stage?: (framed: ReactNode) => ReactNode;
  /** Under the board. */
  children?: ReactNode;
};

export function GameLayout({ boardSize, status, watch, events = null, board, stage, children }: GameLayoutProps) {
  const theme = useBoardTheme();
  const width = boardSize + BOARD_FRAME * 2;
  const framed = <View style={[styles.frame, { backgroundColor: theme.frame, borderBottomColor: theme.frameEdge }]}>{board}</View>;
  return (
    <View style={styles.body}>
      <View style={styles.mentor}>
        <Mentor events={events} status={status} watch={watch} width={width} />
      </View>
      <View style={styles.stage}>{stage ? stage(framed) : framed}</View>
      <View style={[styles.below, { width }]}>{children}</View>
    </View>
  );
}

/** The chances left, as hearts. */
export function Lives({ left, total }: { left: number; total: number }) {
  const { t } = useTranslation();
  return (
    <View style={styles.lives} accessible accessibilityLabel={t("bonus.livesA11y", { count: left })}>
      {Array.from({ length: total }, (_, i) => (
        <SymbolView key={i} name={{ ios: "heart.fill", android: "favorite" }} size={24} tintColor={i < left ? bonusColors.life : bonusColors.lifeLost} />
      ))}
    </View>
  );
}

/** Sends a game's answers to the server. One that did not get through can be sent again as it was. */
export function useSender<Input, Verdict>(
  { mutate, variables, isPending, isPaused, isError }: UseMutationResult<Verdict, Error, Input>,
  onVerdict: (verdict: Verdict, input: Input) => void,
) {
  const send = (input: Input) => mutate(input, { onSuccess: onVerdict });
  // Paused: the connection is gone.
  const failed = isError || isPaused;
  return {
    send,
    sending: isPending && !isPaused,
    failed,
    retry: () => {
      if (failed && variables !== undefined) send(variables);
    },
  };
}

export function SendFailed({ onRetry }: { onRetry: () => void }) {
  const { t } = useTranslation();
  return (
    <View style={styles.failed}>
      <AppText style={styles.failedText}>{t("bonus.sendError")}</AppText>
      <PuzzleButton title={t("common.retry")} onPress={onRetry} />
    </View>
  );
}

const styles = StyleSheet.create({
  body: { flex: 1, alignItems: "center", gap: spacing.md },
  // The Master's hands rest on the board's frame, over it.
  mentor: { zIndex: 2, marginBottom: -spacing.md },
  // A piece dragged off the board passes over what follows.
  stage: { zIndex: 1 },
  frame: { padding: BOARD_FRAME, borderRadius: BOARD_RADIUS + BOARD_FRAME, borderBottomWidth: FRAME_EDGE },
  below: { flex: 1, justifyContent: "center", gap: spacing.md, paddingBottom: spacing.sm },
  lives: { flexDirection: "row", gap: 4 },
  failed: { gap: spacing.sm },
  failedText: { color: puzzleColors.wrong, textAlign: "center" },
});
