import { useState } from "react";
import { useTranslation } from "react-i18next";
import { StyleSheet } from "react-native";

import { AppText } from "@/components/app-text";
import { Button } from "@/components/button";

/** A retry that answers at once still shows it has been tried. */
const MIN_BUSY_MS = 500;

type RetryNoticeProps = {
  title: string;
  message?: string;
  /** The button's text; "Try again" without one. */
  retryLabel?: string;
  onRetry: () => unknown;
};

/**
 * What a screen says when it has nothing to show (an error, no connection, nothing there): a line or two
 * in plain words and "Try again". Never the error's own text: that goes to Sentry (error-tracking.ts).
 */
export function RetryNotice({ title, message, retryLabel, onRetry }: RetryNoticeProps) {
  const { t } = useTranslation();
  const [busy, setBusy] = useState(false);

  const retry = async () => {
    setBusy(true);
    try {
      await Promise.all([onRetry(), new Promise((resolve) => setTimeout(resolve, MIN_BUSY_MS))]);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <AppText variant="title" style={styles.text}>
        {title}
      </AppText>
      {message ? (
        <AppText variant="caption" style={styles.text}>
          {message}
        </AppText>
      ) : null}
      <Button title={retryLabel ?? t("common.retry")} loading={busy} onPress={() => void retry()} />
    </>
  );
}

const styles = StyleSheet.create({ text: { textAlign: "center" } });
