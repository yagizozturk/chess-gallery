import { useQueryClient } from "@tanstack/react-query";
import { useIsFocused } from "expo-router";
import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { ActivityIndicator, StyleSheet, View } from "react-native";

import { queryKeys } from "@/api/keys";
import { RetryNotice } from "@/components/retry-notice";
import { withBasics } from "@/features/basics/basics-section";
import { useBasics } from "@/features/basics/use-basics";
import { JourneyMap } from "@/features/map/journey-map";
import { usePlayJourney } from "@/features/offline/use-play-journey";
import { hasSolved, useFirstOpen } from "@/features/onboarding/first-open";
import { useJourneyOpenSound } from "@/features/sound/journey-open-sound";
import { recheckOnline, useOnline } from "@/lib/network";
import { colors, spacing } from "@/theme";

export default function MapScreen() {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  // The server's journey with the offline solves on top (specs/030-offline-play).
  const { query: journey, data, pendingSync } = usePlayJourney();
  const online = useOnline();
  const focused = useIsFocused();
  // The level was saved just now: the first puzzle opens instead, and the map waits under it (specs/037-first-open).
  const opening = useFirstOpen(data);
  // "Learn the Basics" in front of it (specs/038-learn-the-basics). On a new phone a beginner who has solved
  // nothing waits until the server says whether it is theirs: the map opens on the right step.
  const basics = useBasics();
  const shown = useMemo(() => data && withBasics(data, basics), [data, basics]);
  const waiting = opening || (basics.kind === "loading" && !!data && !hasSolved(data));
  const mapReady = !waiting && !!shown && shown.sections.length > 0;
  // Once a launch, when the map is first seen (specs/031-character-voice).
  useJourneyOpenSound(mapReady && focused);

  if (mapReady) {
    return (
      <JourneyMap
        // With the lessons come or gone it is another list: it opens anew on the step to play.
        key={basics.kind === "active" || basics.kind === "finished" ? "lessons" : "journey"}
        journey={shown}
        fetchedAt={journey.dataUpdatedAt}
        pendingSync={pendingSync}
        onUrlExpired={() => void queryClient.invalidateQueries({ queryKey: queryKeys.journeyAll })}
      />
    );
  }

  return (
    <View style={styles.center}>
      {!data && (!online || journey.isError) ? (
        // Nothing on the device yet (never opened online): the map needs the connection once.
        <RetryNotice
          title={t("loading.journeyTitle")}
          message={t("loading.journeyMessage")}
          retryLabel={t("loading.journeyRetry")}
          onRetry={online ? () => journey.refetch() : recheckOnline}
        />
      ) : waiting || journey.isPending ? (
        <ActivityIndicator color={colors.gold} size="large" />
      ) : (
        <RetryNotice title={t("map.empty")} onRetry={() => journey.refetch()} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.md,
    padding: spacing.xl,
    backgroundColor: colors.background,
  },
});
