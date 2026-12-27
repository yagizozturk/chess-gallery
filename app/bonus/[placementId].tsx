import { useQueryClient } from "@tanstack/react-query";
import { router, useLocalSearchParams } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useCallback, useState } from "react";
import { useTranslation } from "react-i18next";
import { ActivityIndicator, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { useBonus, useStartBonus } from "@/api/bonus";
import { queryKeys } from "@/api/keys";
import type { BonusAnswer, BonusStart } from "@/api/types";
import { AppText } from "@/components/app-text";
import { ScreenHeader } from "@/components/screen-header";
import { BonusIntro } from "@/features/bonus/bonus-intro";
import { BonusResult } from "@/features/bonus/bonus-result";
import { BONUS_GAMES } from "@/features/bonus/games";
import { WheelView } from "@/features/bonus/wheel-view";
import { PuzzleButton } from "@/features/puzzle/puzzle-ui";
import { track } from "@/lib/analytics";
import { useOnline } from "@/lib/network";
import { colors, spacing } from "@/theme";

/**
 * A bonus (specs/034-bonus-games): the wheel if it was not spun yet, then what the game is, the game, and
 * its result. It may be left at any time: a try left behind is simply given up. Playing it needs the
 * connection.
 */
export default function BonusScreen() {
  const { t } = useTranslation();
  const { placementId } = useLocalSearchParams<{ placementId: string }>();
  const queryClient = useQueryClient();
  const online = useOnline();
  const bonus = useBonus(placementId);
  const start = useStartBonus(placementId);
  const [round, setRound] = useState<BonusStart | null>(null);
  const [answer, setAnswer] = useState<BonusAnswer | null>(null);
  const info = bonus.data;
  const game = info?.game ?? null;

  const onStart = () => {
    start.mutate(undefined, {
      onSuccess: (started) => {
        if (info) track("bonus_started", { kind: info.kind, game: started.type });
        setAnswer(null);
        setRound(started);
      },
    });
  };
  const kind = info?.kind;
  const onDone = useCallback(
    (result: BonusAnswer) => {
      if (kind && round) {
        track("bonus_finished", { kind, game: round.type, won: result.status === "won", first_win: result.reward !== null });
      }
      setAnswer(result);
    },
    [kind, round],
  );

  const content = () => {
    if (!info || (!online && !round)) {
      return (
        <View style={styles.center}>
          {bonus.isError || !online ? (
            <>
              <AppText variant="title" style={styles.centerText}>
                {t(online ? "bonus.loadError" : "offline.needed")}
              </AppText>
              {online ? null : <AppText style={styles.centerText}>{t("bonus.offline")}</AppText>}
              <PuzzleButton title={t("common.retry")} onPress={() => void bonus.refetch()} />
            </>
          ) : (
            <ActivityIndicator color={colors.gold} size="large" />
          )}
        </View>
      );
    }
    if (round) {
      const Game = BONUS_GAMES[round.type];
      return <Game key={round.attempt_id} start={round} info={info} onDone={onDone} />;
    }
    if (!game) return <WheelView placementId={placementId} onDone={(spun) => queryClient.setQueryData(queryKeys.bonus(placementId), spun)} />;
    return <BonusIntro info={info} game={game} loading={start.isPending} failed={start.isError} onStart={onStart} />;
  };

  const title = round && game ? game.title : info ? t(`bonus.${info.kind}`) : "";
  return (
    <View style={styles.root}>
      <StatusBar style="light" />
      <SafeAreaView style={styles.fill} edges={["top", "bottom"]}>
        <ScreenHeader title={title} />
        {content()}
      </SafeAreaView>
      {answer && info ? (
        <BonusResult answer={answer} kind={info.kind} starting={start.isPending} onAgain={onStart} onContinue={() => router.back()} />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  fill: { flex: 1 },
  center: { flex: 1, alignItems: "center", justifyContent: "center", gap: spacing.lg, padding: spacing.xl },
  centerText: { textAlign: "center" },
});
