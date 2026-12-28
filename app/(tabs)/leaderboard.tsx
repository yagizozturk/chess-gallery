import { useQueryClient } from "@tanstack/react-query";
import { useFocusEffect } from "expo-router";
import { SymbolView } from "expo-symbols";
import { Fragment, useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { ActivityIndicator, ScrollView, StyleSheet, useWindowDimensions, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { useJourney } from "@/api/journey";
import { queryKeys } from "@/api/keys";
import { useLeaderboard } from "@/api/leaderboard";
import type { LeaderboardEntry, LeaderboardPeriod } from "@/api/types";
import { AppText } from "@/components/app-text";
import { Button } from "@/components/button";
import { Card } from "@/components/card";
import { SegmentedSwitch } from "@/components/segmented-switch";
import { countdown } from "@/features/leaderboard/countdown";
import { useOnline } from "@/lib/network";
import { LeaderboardRow } from "@/features/leaderboard/leaderboard-row";
import { Podium } from "@/features/leaderboard/podium";
import { TOP_BAR_HEIGHT, TopBar } from "@/features/map/top-bar";
import { placeOfLevel } from "@/features/titles/title-rules";
import { useTitleText } from "@/features/titles/use-title-text";
import { colors, playFonts, radius, spacing } from "@/theme";

const PADDING = spacing.lg;
/** On a tablet the stage stops growing. */
const MAX_PODIUM = 480;
/** How often "Ends in …" is redrawn; it shows minutes at most. */
const TICK_MS = 15_000;

/**
 * The coin leaderboard (specs/017-leaderboard): weekly or all time, the top three on the stage, the rest
 * in a list, the player's own rank pinned above the tab bar.
 */
export default function LeaderboardScreen() {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const { width } = useWindowDimensions();
  const [period, setPeriod] = useState<LeaderboardPeriod>("weekly");
  // Both boards load at once, so switching is instant.
  const weekly = useLeaderboard("weekly");
  const allTime = useLeaderboard("all_time");
  const board = period === "weekly" ? weekly : allTime;
  const journey = useJourney().data;
  const player = journey?.player;
  // The title beside each name (specs/035-title-bar), from the level the server gives.
  const titleText = useTitleText();
  const titleOf = (entry: LeaderboardEntry) =>
    entry.title_level && journey?.brush_rules ? titleText.full(placeOfLevel(entry.title_level, journey.brush_rules)) : null;

  // Coins may have changed on the map since the tab was last open.
  useFocusEffect(
    useCallback(() => {
      void queryClient.refetchQueries({ queryKey: queryKeys.leaderboardAll, stale: true }, { cancelRefetch: false });
    }, [queryClient]),
  );

  const onWeekEnded = useCallback(() => {
    void queryClient.invalidateQueries({ queryKey: queryKeys.leaderboard("weekly") });
  }, [queryClient]);

  const title = (
    <AppText style={styles.title} accessibilityRole="header" numberOfLines={1} adjustsFontSizeToFit>
      {t("leaderboard.title")}
    </AppText>
  );
  const online = useOnline();
  const entries = board.data?.entries ?? [];
  const me = board.data?.me;

  return (
    <SafeAreaView style={styles.root} edges={["top"]}>
      {player ? (
        <TopBar coins={player.coins} cleanStreak={player.clean_streak} leading={title} />
      ) : (
        <View style={styles.titleOnly}>{title}</View>
      )}
      <View style={styles.switch}>
        <SegmentedSwitch
          options={[
            { value: "weekly", label: t("leaderboard.weekly") },
            { value: "all_time", label: t("leaderboard.allTime") },
          ]}
          value={period}
          onChange={setPeriod}
        />
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        {board.data ? (
          <>
            {board.data.ends_at ? <EndsIn endsAt={board.data.ends_at} onEnded={onWeekEnded} /> : null}
            <Podium entries={entries.slice(0, 3)} titleOf={titleOf} width={Math.min(width - 2 * PADDING, MAX_PODIUM)} />
            {entries.length === 0 ? <AppText style={styles.empty}>{t("leaderboard.empty")}</AppText> : null}
            {entries.length > 3 ? (
              // A Card: its dark edge is a layer under the face, not a bottom border that made a seam on the corners.
              <View style={styles.listBox}>
                <Card style={styles.list}>
                  {entries.slice(3).map((entry, index) => (
                    <Fragment key={index}>
                      {index > 0 ? <View style={styles.divider} /> : null}
                      <LeaderboardRow entry={entry} title={titleOf(entry)} />
                    </Fragment>
                  ))}
                </Card>
              </View>
            ) : null}
          </>
        ) : !online ? (
          // The board is the server's, never kept on the device (specs/030-offline-play).
          <View style={styles.center}>
            <AppText variant="title" style={styles.centerText}>
              {t("offline.needed")}
            </AppText>
            <AppText variant="caption" style={styles.centerText}>
              {t("offline.neededMessage")}
            </AppText>
          </View>
        ) : board.isError ? (
          <View style={styles.center}>
            <AppText variant="title" style={styles.centerText}>
              {t("loading.errorTitle")}
            </AppText>
            <AppText variant="caption" style={styles.centerText}>
              {board.error.message}
            </AppText>
            <Button title={t("common.retry")} onPress={() => void board.refetch()} />
          </View>
        ) : (
          <ActivityIndicator style={styles.center} color={colors.gold} size="large" />
        )}
      </ScrollView>

      {me ? (
        <View style={styles.footer}>
          <LeaderboardRow entry={me} title={titleOf(me)} variant="me" />
        </View>
      ) : null}
    </SafeAreaView>
  );
}

/** "Ends in 3d 12h" under the switch, counting down to the weekly board's reset; refetches it at zero. */
function EndsIn({ endsAt, onEnded }: { endsAt: string; onEnded: () => void }) {
  const { t } = useTranslation();
  const end = Date.parse(endsAt);
  const [now, setNow] = useState(Date.now);

  useEffect(() => {
    const tick = () => {
      const time = Date.now();
      setNow(time);
      if (time >= end) onEnded();
    };
    tick();
    const id = setInterval(tick, TICK_MS);
    return () => clearInterval(id);
  }, [end, onEnded]);

  const left = countdown(end, now);
  return (
    <View style={styles.endsIn}>
      <SymbolView name={{ ios: "clock", android: "schedule" }} size={22} tintColor={colors.accent} weight="bold" />
      <AppText style={styles.endsInText} maxFontSizeMultiplier={1.3}>
        {t("leaderboard.endsIn", { time: t(`leaderboard.${left.unit}`, left) })}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  title: { fontFamily: playFonts.heading, fontSize: 34, color: colors.text },
  titleOnly: { height: TOP_BAR_HEIGHT, justifyContent: "center", paddingHorizontal: spacing.lg },
  switch: { paddingHorizontal: PADDING, paddingTop: spacing.sm },
  content: { alignItems: "center", gap: spacing.md, paddingHorizontal: PADDING, paddingTop: spacing.md, paddingBottom: spacing.lg },
  endsIn: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  endsInText: { fontFamily: playFonts.bodyBold, fontSize: 18, color: colors.accent, fontVariant: ["tabular-nums"] },
  empty: { textAlign: "center", color: colors.textMuted, paddingHorizontal: spacing.lg },
  listBox: { alignSelf: "stretch" },
  list: { gap: 0, paddingHorizontal: 0, paddingVertical: spacing.xs, borderRadius: radius.xl + 4 },
  divider: { height: 1.5, marginHorizontal: spacing.lg, backgroundColor: colors.border },
  center: { alignSelf: "stretch", alignItems: "center", gap: spacing.md, paddingVertical: spacing.xxxl },
  centerText: { textAlign: "center" },
  footer: { paddingHorizontal: PADDING, paddingTop: spacing.sm, paddingBottom: spacing.md },
});
