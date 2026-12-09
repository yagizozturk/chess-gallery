import { useTranslation } from "react-i18next";
import { ActivityIndicator, StyleSheet, View } from "react-native";

import { AppText } from "@/components/app-text";
import { Button } from "@/components/button";
import { Screen } from "@/components/screen";
import { useAppRouteState } from "@/features/auth/use-app-route-state";
import { colors, spacing } from "@/theme";

export default function LoadingScreen() {
  const { t } = useTranslation();
  const { error, retry } = useAppRouteState();

  return (
    <Screen>
      <View style={styles.center}>
        {error ? (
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
