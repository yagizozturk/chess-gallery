import { router, useLocalSearchParams } from "expo-router";
import { SymbolView } from "expo-symbols";
import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import { ActivityIndicator, Alert, BackHandler, Pressable, StyleSheet, View } from "react-native";
import Animated, {
  FadeIn,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withTiming,
} from "react-native-reanimated";
import { SafeAreaView } from "react-native-safe-area-context";

import { AppText } from "@/components/app-text";
import { Button } from "@/components/button";
import { ParchmentBackground } from "@/features/map/art";
import { GalleryBoard } from "@/features/puzzle/board/gallery-board";
import { useBoardSize } from "@/features/puzzle/board/use-board-size";
import { setPendingReveal } from "@/features/puzzle/pending-reveal";
import { PuzzleResult } from "@/features/puzzle/puzzle-result";
import { usePuzzlePlayer } from "@/features/puzzle/use-puzzle-player";
import { useCoordinatesShown } from "@/features/settings/coordinates-setting";
import { colors, fonts, mapColors, radius, spacing } from "@/theme";

const FRAME = 8;

export default function PuzzleScreen() {
  const { t } = useTranslation();
  const { chapterId, sectionId, n, total } = useLocalSearchParams<{
    chapterId: string;
    sectionId?: string;
    n?: string;
    total?: string;
  }>();
  const step = Number(n ?? 1);
  const steps = Number(total ?? 1);
  const player = usePuzzlePlayer(chapterId);
  const coordinates = useCoordinatesShown();
  const boardSize = useBoardSize({ horizontalPadding: spacing.lg + FRAME });

  // A wrong move shakes the board.
  const shake = useSharedValue(0);
  useEffect(() => {
    if (player.wrongCount === 0) return;
    shake.value = withSequence(
      withTiming(-9, { duration: 50 }),
      withTiming(9, { duration: 70 }),
      withTiming(-6, { duration: 60 }),
      withTiming(4, { duration: 50 }),
      withTiming(0, { duration: 40 }),
    );
  }, [player.wrongCount, shake]);
  const shakeStyle = useAnimatedStyle(() => ({ transform: [{ translateX: shake.value }] }));

  const confirmAbandon = () => {
    if (player.status === "loading" || player.status === "error") {
      router.back();
      return;
    }
    Alert.alert(t("puzzle.abandonTitle"), t("puzzle.abandonBody"), [
      { text: t("puzzle.keepPlaying"), style: "cancel" },
      { text: t("puzzle.abandonConfirm"), style: "destructive", onPress: () => player.abandon(() => router.back()) },
    ]);
  };

  // Android back: the same confirmation as the close button (or Continue on the result).
  useEffect(() => {
    const subscription = BackHandler.addEventListener("hardwareBackPress", () => {
      if (player.status === "result") onContinue();
      else confirmAbandon();
      return true;
    });
    return () => subscription.remove();
  });

  const onContinue = () => {
    const result = player.result;
    if (result && sectionId) {
      setPendingReveal({ sectionId, tileIndex: result.revealed_tile_index, guessUnlocked: result.guess_unlocked });
    }
    router.back();
  };

  const engine = player.engine;
  const side = engine?.playerSide ?? "w";
  const prompt = player.assignment
    ? t(`puzzle.prompt.${player.assignment.puzzle_type}_${side}` as "puzzle.prompt.tactic_w")
    : t("puzzle.status.loading");

  const statusText = (() => {
    switch (player.status) {
      case "loading":
        return t("puzzle.status.loading");
      case "intro":
        return t("puzzle.status.opponent");
      case "saving":
        return t("puzzle.status.saving");
      default:
        if (engine?.phase === "solved") return t(player.lastFeedback === "alternative" ? "puzzle.status.alternative" : "puzzle.status.solved");
        if (engine?.phase === "opponent") return t("puzzle.status.opponent");
        if (player.lastFeedback === "wrong") return t("puzzle.status.wrong");
        if (player.lastFeedback === "correct") return t("puzzle.status.correct");
        if (player.restarted) return t("puzzle.status.restarted");
        return t("puzzle.status.yourTurn");
    }
  })();
  const statusColor =
    player.lastFeedback === "wrong" && engine?.phase === "player"
      ? colors.danger
      : engine?.phase === "solved" || (player.lastFeedback === "correct" && engine?.phase === "player")
        ? colors.success
        : mapColors.ink;

  if (player.status === "result" && player.result) {
    return (
      <View style={styles.root}>
        <ParchmentBackground />
        <SafeAreaView style={styles.fill} edges={["top", "bottom"]}>
          <PuzzleResult result={player.result} step={step} total={steps} onContinue={onContinue} />
        </SafeAreaView>
      </View>
    );
  }

  return (
    <View style={styles.root}>
      <ParchmentBackground />
      <SafeAreaView style={styles.fill} edges={["top", "bottom"]}>
        <View style={styles.header}>
          <Pressable
            onPress={confirmAbandon}
            style={styles.close}
            accessibilityRole="button"
            accessibilityLabel={t("puzzle.abandon")}
            hitSlop={8}
          >
            <SymbolView name={{ ios: "xmark", android: "close" }} size={18} tintColor={colors.navy} />
          </Pressable>
          <AppText style={styles.title}>{t("puzzle.title", { n: step, total: steps })}</AppText>
          <View style={styles.counter}>
            {engine ? (
              <AppText variant="caption" style={styles.counterText}>
                {t("puzzle.moves", { found: player.movesFound, total: player.movesTotal })}
              </AppText>
            ) : null}
          </View>
        </View>

        {player.status === "error" ? (
          <View style={styles.center}>
            <AppText style={styles.errorTitle}>{t("puzzle.loadError")}</AppText>
            {player.error ? (
              <AppText variant="caption" style={styles.errorDetail}>
                {player.error.message}
              </AppText>
            ) : null}
            <Button title={t("common.back")} variant="secondary" onPress={() => router.back()} />
          </View>
        ) : (
          <View style={styles.body}>
            <View style={styles.prompt}>
              <View style={[styles.sideDot, side === "w" ? styles.sideWhite : styles.sideBlack]} />
              <AppText style={styles.promptText}>{prompt}</AppText>
            </View>
            <Animated.View key={statusText} entering={FadeIn.duration(180)}>
              <AppText style={[styles.status, { color: statusColor }]}>{statusText}</AppText>
            </Animated.View>

            <Animated.View style={[styles.frame, shakeStyle]}>
              {engine ? (
                <View onLayout={player.onBoardReady}>
                  <GalleryBoard
                    key={player.assignment?.attempt_id}
                    ref={player.boardRef}
                    // The starting position only: later positions come through the board's own moves.
                    fen={player.assignment?.start_fen ?? engine.fen}
                    orientation={side === "w" ? "white" : "black"}
                    size={boardSize}
                    interactive={player.interactive}
                    marks={player.marks}
                    coordinates={coordinates}
                    onMove={player.onMove}
                  />
                </View>
              ) : (
                <View style={[styles.boardPlaceholder, { width: boardSize, height: boardSize }]}>
                  <ActivityIndicator color={mapColors.ink} />
                </View>
              )}
            </Animated.View>

            <View style={styles.actions}>
              {player.saveFailed ? (
                <>
                  <AppText variant="caption" style={styles.errorDetail}>
                    {t("puzzle.saveError")}
                  </AppText>
                  <Button title={t("common.retry")} onPress={() => player.retrySave()} />
                </>
              ) : (
                <Button
                  title={player.hintsLeft > 0 ? `${t("puzzle.hint")} · ${t("puzzle.hintsLeft", { count: player.hintsLeft })}` : t("puzzle.noHints")}
                  variant="secondary"
                  disabled={!player.canHint}
                  icon={
                    <SymbolView
                      name={{ ios: "lightbulb.fill", android: "lightbulb" }}
                      size={18}
                      tintColor={player.canHint ? colors.goldDark : colors.textMuted}
                    />
                  }
                  onPress={player.hint}
                />
              )}
            </View>
          </View>
        )}
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: mapColors.parchment },
  fill: { flex: 1 },
  header: { flexDirection: "row", alignItems: "center", paddingHorizontal: spacing.lg, paddingTop: spacing.xs, gap: spacing.md },
  close: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(251, 247, 238, 0.85)",
  },
  title: { flex: 1, textAlign: "center", fontFamily: fonts.displayBold, fontSize: 22, color: colors.navy },
  counter: { minWidth: 40, alignItems: "flex-end" },
  counterText: { color: mapColors.ink, fontVariant: ["tabular-nums"] },
  body: { flex: 1, alignItems: "center", paddingTop: spacing.lg, gap: spacing.md },
  prompt: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderRadius: radius.pill,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  sideDot: { width: 16, height: 16, borderRadius: 8, borderWidth: 1.5, borderColor: colors.navy },
  sideWhite: { backgroundColor: "#FFFFFF" },
  sideBlack: { backgroundColor: colors.navy },
  promptText: { fontFamily: fonts.displayBold, fontSize: 20, color: colors.navy },
  status: { fontSize: 15, fontWeight: "600", minHeight: 20 },
  frame: {
    // A piece dragged off the board passes over what follows it.
    zIndex: 1,
    padding: FRAME,
    borderRadius: radius.sm,
    backgroundColor: mapColors.walnut,
    borderWidth: 2,
    borderColor: mapColors.gilt,
    shadowColor: "#000",
    shadowOpacity: 0.25,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 6 },
  },
  boardPlaceholder: { alignItems: "center", justifyContent: "center", backgroundColor: mapColors.parchmentShade },
  actions: { alignSelf: "stretch", paddingHorizontal: spacing.xl, gap: spacing.sm, marginTop: spacing.sm },
  center: { flex: 1, alignItems: "center", justifyContent: "center", gap: spacing.md, padding: spacing.xl },
  errorTitle: { fontFamily: fonts.displayBold, fontSize: 22, color: colors.navy },
  errorDetail: { color: colors.danger, textAlign: "center" },
});
