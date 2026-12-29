import { SymbolView } from "expo-symbols";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { ActivityIndicator, Alert, Pressable, StyleSheet, View } from "react-native";

import { AppText } from "@/components/app-text";
import { Card } from "@/components/card";
import { retryAlert } from "@/components/retry-alert";
import { useToast } from "@/components/toast";
import { requireOnline } from "@/features/offline/require-online";
import { deleteAccount } from "@/features/auth/account";
import { withButtonSound } from "@/features/sound/button-sound";
import { colors, playFonts, spacing } from "@/theme";

/**
 * The profile's last card: "Delete my account" (App Store Guideline 5.1.1(v), specs/027). Two
 * confirmations, then (Apple accounts) Apple's own sheet; the app starts over as a new guest.
 */
export function DeleteAccountCard() {
  const { t } = useTranslation();
  const toast = useToast();
  const [deleting, setDeleting] = useState(false);

  const run = async () => {
    setDeleting(true);
    const outcome = await deleteAccount();
    setDeleting(false);
    if (outcome.kind === "error") retryAlert(t, t("account.deleteFailedTitle"), () => void run());
    else if (outcome.kind === "deleted") toast.show({ title: t("account.deletedTitle"), message: t("account.deletedBody"), tone: "info" });
  };

  // Deleting is the server's work (specs/030-offline-play: online only).
  const confirmTwice = () =>
    requireOnline(toast, t) &&
    Alert.alert(t("account.deleteTitle"), t("account.deleteBody"), [
      { text: t("common.cancel"), style: "cancel" },
      {
        text: t("account.deleteContinue"),
        style: "destructive",
        onPress: () =>
          Alert.alert(t("account.deleteSureTitle"), t("account.deleteSureBody"), [
            { text: t("common.cancel"), style: "cancel" },
            { text: t("account.deleteConfirm"), style: "destructive", onPress: () => void run() },
          ]),
      },
    ]);

  return (
    <Card style={styles.card}>
      <Pressable
        style={({ pressed }) => [styles.row, pressed && styles.pressed]}
        onPress={withButtonSound(confirmTwice)}
        disabled={deleting}
        accessibilityRole="button"
        accessibilityState={{ busy: deleting, disabled: deleting }}
        accessibilityLabel={t("account.delete")}
        accessibilityHint={t("account.deleteHint")}
      >
        <View style={styles.icon}>
          <SymbolView name={{ ios: "trash.fill", android: "delete" }} size={28} tintColor={colors.danger} />
        </View>
        <View style={styles.text}>
          <AppText style={styles.title}>{t("account.delete")}</AppText>
          <AppText style={styles.hint}>{t("account.deleteHint")}</AppText>
        </View>
        {deleting ? <ActivityIndicator color={colors.danger} /> : null}
      </Pressable>
    </Card>
  );
}

const styles = StyleSheet.create({
  // The row fills the card's face, so a press lights all of it (as the licences row).
  card: { padding: 0, overflow: "hidden" },
  row: { flexDirection: "row", alignItems: "center", gap: spacing.md, paddingHorizontal: spacing.lg, paddingVertical: spacing.xl },
  pressed: { backgroundColor: colors.surfacePressed },
  icon: { width: 46, alignItems: "center", justifyContent: "center" },
  text: { flex: 1, gap: 2 },
  title: { fontFamily: playFonts.heading, fontSize: 22, lineHeight: 28, color: colors.danger },
  hint: { fontFamily: playFonts.body, fontSize: 15, lineHeight: 20, color: colors.accent },
});
