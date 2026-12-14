import { useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { ActivityIndicator, StyleSheet, View } from "react-native";

import { useJourney } from "@/api/journey";
import { queryKeys } from "@/api/keys";
import { AppText } from "@/components/app-text";
import { Button } from "@/components/button";
import { JourneyMap } from "@/features/map/journey-map";
import { colors, spacing } from "@/theme";

export default function MapScreen() {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const journey = useJourney();

  if (journey.data && journey.data.sections.length > 0) {
    return (
      <JourneyMap
        journey={journey.data}
        onUrlExpired={() => void queryClient.invalidateQueries({ queryKey: queryKeys.journeyAll })}
      />
    );
  }

  return (
    <View style={styles.center}>
      {journey.isPending ? (
        <ActivityIndicator color={colors.gold} size="large" />
      ) : journey.isError ? (
        <>
          <AppText variant="title" style={styles.centerText}>
            {t("loading.errorTitle")}
          </AppText>
          <AppText variant="caption" style={styles.centerText}>
            {journey.error.message}
          </AppText>
          <Button title={t("common.retry")} onPress={() => void journey.refetch()} />
        </>
      ) : (
        <AppText style={styles.empty}>{t("map.empty")}</AppText>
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
  centerText: { textAlign: "center" },
  empty: { textAlign: "center", color: colors.textMuted },
});
