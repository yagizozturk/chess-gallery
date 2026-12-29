import type { TFunction } from "i18next";
import { Alert } from "react-native";

/** Something the player asked for failed: a plain line, Cancel and "Try again". The details go to Sentry. */
export function retryAlert(t: TFunction, title: string, onRetry: () => void): void {
  Alert.alert(title, t("common.errorMessage"), [
    { text: t("common.cancel"), style: "cancel" },
    { text: t("common.retry"), onPress: onRetry },
  ]);
}
