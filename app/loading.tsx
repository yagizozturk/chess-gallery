import { useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import { ActivityIndicator, StyleSheet, View } from "react-native";

import { AppText } from "@/components/app-text";
import { Button } from "@/components/button";
import { Screen } from "@/components/screen";
import { useAppRouteState } from "@/features/auth/use-app-route-state";
import { colors, spacing } from "@/theme";

export default function LoadingScreen() {
  const { t } = useTranslation();
  const { error, offline, retry } = useAppRouteState();
  // Back online after a failed start offline: try again by itself.
  const wasOffline = useRef(offline);
  useEffect(() => {
    if (wasOffline.current && !offline && error) retry();
    wasOffline.current = offline;
  }, [offline, error, retry]);

  return (
    <Screen>
      <View style={styles.center}>
        {offline ? (
          // The first launch (and onboarding) needs the connection; it goes on by itself when it is back.
          <>
            <AppText variant="title" style={styles.text}>
              {t("offline.needed")}
            </AppText>
            <AppText variant="caption" style={styles.text}>
              {t("offline.firstLaunch")}
            </AppText>
          </>
        ) : error ? (
          <>
            <AppText variant="title" style={styles.text}>
              {t("loading.errorTitle")}
            </AppText>
            <AppText variant="caption" style={styles.text}>
              {error}
            </AppText>
            <Button title={t("common.retry")} onPress={retry} />
          </>
        ) : (
          <ActivityIndicator color={colors.gold} size="large" />
        )}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, justifyContent: "center", gap: spacing.lg },
  text: { textAlign: "center" },
});
