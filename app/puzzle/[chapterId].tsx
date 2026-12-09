import { router, useLocalSearchParams } from "expo-router";
import { SymbolView } from "expo-symbols";
import { useRef } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, StyleSheet, View } from "react-native";

import { useSavePuzzleAttempt, useStartPuzzleAttempt } from "@/api/puzzles";
import type { SaveAttemptResult } from "@/api/types";
import { AppText } from "@/components/app-text";
import { Button } from "@/components/button";
import { GildedFrame } from "@/components/gilded-frame";
import { Screen } from "@/components/screen";
import { useToast } from "@/components/toast";
import { KnightToken } from "@/features/map/art";
import { colors, spacing } from "@/theme";

/**
 * Placeholder for the puzzle player (next slice). In development builds it can record a solve or a
 * failure through the real RPCs, so the map, tiles and guess flow can be exercised end to end.
 */
export default function PuzzleScreen() {
  const { t } = useTranslation();
  const toast = useToast();
  const { chapterId, n } = useLocalSearchParams<{ chapterId: string; n?: string; total?: string }>();
  const start = useStartPuzzleAttempt();
  const save = useSavePuzzleAttempt();
  const startedAt = useRef(Date.now());

  const announce = (result: SaveAttemptResult) => {
    if (result.revealed_tile_index !== null) toast.show({ title: t("puzzle.tileOpened"), tone: "success" });
    if (result.coins.total > 0) toast.show({ title: t("common.coins", { count: result.coins.total }), tone: "gold" });
    if (result.guess_unlocked) toast.show({ title: t("section.newGuess"), tone: "info" });
  };

  const record = async (status: "completed" | "failed") => {
    if (!chapterId) return;
    const assignment = await start.mutateAsync(chapterId);
    const playerMoves = Math.floor((assignment.moves.split(" ").length + 1) / 2);
    const result = await save.mutateAsync({
      attemptId: assignment.attempt_id,
      status,
      clientDurationMs: Date.now() - startedAt.current,
      correctMoveCount: status === "completed" ? playerMoves : 0,
      wrongMoveCount: status === "completed" ? 0 : 1,
      hintCount: 0,
      maxCorrectStreak: status === "completed" ? playerMoves : 0,
    });
    announce(result);
    router.back();
  };

  const busy = start.isPending || save.isPending;
  const error = start.error ?? save.error;

  return (
    <Screen
      footer={
        __DEV__ ? (
          <>
            {error ? <AppText variant="caption" style={styles.error}>{error.message}</AppText> : null}
            <Button title={t("puzzle.devSolve")} loading={busy} onPress={() => void record("completed")} />
            <Button title={t("puzzle.devFail")} variant="secondary" disabled={busy} onPress={() => void record("failed")} />
          </>
        ) : undefined
      }
    >
      <Pressable onPress={() => router.back()} style={styles.close} accessibilityRole="button" accessibilityLabel={t("common.close")}>
        <SymbolView name={{ ios: "xmark", android: "close" }} size={18} tintColor={colors.navy} />
      </Pressable>
      <View style={styles.body}>
        <AppText variant="hero">{t("puzzle.title", { n: n ?? "?" })}</AppText>
        <GildedFrame>
          <View style={styles.board}>
            <KnightToken size={96} />
            <AppText variant="subtitle" style={styles.center}>
              {t("puzzle.placeholder")}
            </AppText>
          </View>
        </GildedFrame>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  close: {
    alignSelf: "flex-end",
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.surface,
  },
  body: { flex: 1, justifyContent: "center", gap: spacing.xl },
  board: { alignItems: "center", gap: spacing.lg, paddingVertical: spacing.xxl },
  center: { textAlign: "center" },
  error: { color: colors.danger, textAlign: "center" },
});
