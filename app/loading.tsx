import { useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import { ActivityIndicator, StyleSheet, View } from "react-native";

import { RetryNotice } from "@/components/retry-notice";
import { Screen } from "@/components/screen";
import { useAppRouteState } from "@/features/auth/use-app-route-state";
import { recheckOnline } from "@/lib/network";
import { colors, spacing } from "@/theme";

export default function LoadingScreen() {
  const { t } = useTranslation();
  const { failed, offline, retry } = useAppRouteState();
  // Back online after a failed start offline: try again by itself.
  const wasOffline = useRef(offline);
  useEffect(() => {
    if (wasOffline.current && !offline && failed) retry();
    wasOffline.current = offline;
  }, [offline, failed, retry]);

  return (
    <Screen>
      <View style={styles.center}>
        {offline || failed ? (
          // The first launch (and onboarding) needs the connection; it goes on by itself when it is back.
          <RetryNotice
            title={t("loading.journeyTitle")}
            message={t("loading.journeyMessage")}
            retryLabel={t("loading.journeyRetry")}
            onRetry={offline ? recheckOnline : retry}
          />
        ) : (
          <ActivityIndicator color={colors.gold} size="large" />
        )}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, justifyContent: "center", gap: spacing.lg },
});
