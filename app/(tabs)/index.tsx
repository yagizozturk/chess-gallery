import { useQueryClient } from "@tanstack/react-query";
import { useIsFocused } from "expo-router";
import { useTranslation } from "react-i18next";
import { ActivityIndicator, StyleSheet, View } from "react-native";

import { queryKeys } from "@/api/keys";
import { RetryNotice } from "@/components/retry-notice";
import { JourneyMap } from "@/features/map/journey-map";
import { usePlayJourney } from "@/features/offline/use-play-journey";
import { useFirstOpen } from "@/features/onboarding/first-open";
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
  const waiting = useFirstOpen(data);
  const mapReady = !waiting && !!data && data.sections.length > 0;
  // Once a launch, when the map is first seen (specs/031-character-voice).
  useJourneyOpenSound(mapReady && focused);

  if (mapReady) {
    return (
      <JourneyMap
        journey={data}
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
