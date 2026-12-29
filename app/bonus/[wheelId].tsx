import { useQueryClient } from "@tanstack/react-query";
import { router, useLocalSearchParams } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useCallback, useState } from "react";
import { useTranslation } from "react-i18next";
import { ActivityIndicator, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { useBonus, useStartBonus } from "@/api/bonus";
import { queryKeys } from "@/api/keys";
import type { BonusStart, BonusVerdict } from "@/api/types";
import { AppText } from "@/components/app-text";
import { BonusHeader } from "@/features/bonus/bonus-header";
import { BonusIntro } from "@/features/bonus/bonus-intro";
import { BonusResult } from "@/features/bonus/bonus-result";
import { BonusGameView } from "@/features/bonus/games";
import { WheelView } from "@/features/bonus/wheel-view";
import { PuzzleButton } from "@/features/puzzle/puzzle-ui";
import { track } from "@/lib/analytics";
import { useOnline } from "@/lib/network";
import { colors, spacing } from "@/theme";

/** A try under way. again: right after another one. */
type Round = { start: BonusStart; again: boolean };

/**
 * A wheel's bonus (specs/036-bonus-games): the wheel if it was not spun yet, then what the game is, the
 * game, and its result. Skip leaves any of them for the map; the game is found again as it was left.
 */
export default function BonusScreen() {
  const { t } = useTranslation();
  const { wheelId } = useLocalSearchParams<{ wheelId: string }>();
  const queryClient = useQueryClient();
  const online = useOnline();
  const bonus = useBonus(wheelId);
  const start = useStartBonus(wheelId);
  const [round, setRound] = useState<Round | null>(null);
  const [verdict, setVerdict] = useState<BonusVerdict | null>(null);
  const info = bonus.data;
  const game = info?.game ?? null;

  const leave = () => router.back();
  const onStart = () => {
    start.mutate(undefined, {
      onSuccess: (started) => {
        track("bonus_started", { game: started.type });
        setRound({ start: started, again: round !== null });
        setVerdict(null);
      },
    });
  };
  const onDone = useCallback(
    (result: BonusVerdict) => {
      if (round) track("bonus_finished", { game: round.start.type, won: result.status === "won", paid: result.reward !== null });
      setVerdict(result);
    },
    [round],
  );

  const content = () => {
    if (info && round) return <BonusGameView key={round.start.attempt_id} start={round.start} info={info} again={round.again} onDone={onDone} />;
    if (!online || bonus.isError) {
      return (
        <View style={styles.center}>
          <AppText variant="title" style={styles.centerText}>
            {t(online ? "bonus.loadError" : "offline.needed")}
          </AppText>
          {online ? null : <AppText style={styles.centerText}>{t("bonus.offline")}</AppText>}
          <PuzzleButton title={t("common.retry")} onPress={() => void bonus.refetch()} />
        </View>
      );
    }
    if (!info) {
      return (
        <View style={styles.center}>
          <ActivityIndicator color={colors.gold} size="large" />
        </View>
      );
    }
    if (!game) return <WheelView wheelId={wheelId} onDone={(spun) => queryClient.setQueryData(queryKeys.bonus(wheelId), spun)} />;
    return <BonusIntro info={info} game={game} loading={start.isPending} failed={start.isError} onStart={onStart} />;
  };

  return (
    <View style={styles.root}>
      <StatusBar style="light" />
      <SafeAreaView style={styles.fill} edges={["top", "bottom"]}>
        <BonusHeader title={round ? t(`bonus.games.${round.start.type}.title`) : t("bonus.wheel")} onSkip={leave} />
        {content()}
      </SafeAreaView>
      {verdict && round ? (
        <BonusResult start={round.start} verdict={verdict} starting={start.isPending} onAgain={onStart} onContinue={leave} />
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
