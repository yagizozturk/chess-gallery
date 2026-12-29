import { useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { ActivityIndicator, StyleSheet, View } from "react-native";

import { queryKeys } from "@/api/keys";
import { RetryNotice } from "@/components/retry-notice";
import { JourneyMap } from "@/features/map/journey-map";
import { usePlayJourney } from "@/features/offline/use-play-journey";
import { useJourneyOpenSound } from "@/features/sound/journey-open-sound";
import { recheckOnline, useOnline } from "@/lib/network";
import { colors, spacing } from "@/theme";

export default function MapScreen() {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  // The server's journey with the offline solves on top (specs/030-offline-play).
  const { query: journey, data, pendingSync } = usePlayJourney();
  const online = useOnline();
  const mapShown = !!data && data.sections.length > 0;
  // Once a launch, when the map is first seen (specs/031-character-voice).
  useJourneyOpenSound(mapShown);

  if (data && data.sections.length > 0) {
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
      {!data && !online ? (
        // Nothing on the device yet (never opened online): the gallery needs the connection once.
        <RetryNotice title={t("offline.needed")} message={t("offline.firstLaunch")} onRetry={recheckOnline} />
      ) : journey.isPending ? (
        <ActivityIndicator color={colors.gold} size="large" />
      ) : journey.isError ? (
        <RetryNotice title={t("loading.errorTitle")} message={t("common.errorMessage")} onRetry={() => journey.refetch()} />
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
