import { useMutation } from "@tanstack/react-query";
import { SymbolView } from "expo-symbols";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Alert, StyleSheet, Switch, View } from "react-native";

import { AppText } from "@/components/app-text";
import { Button } from "@/components/button";
import { Screen } from "@/components/screen";
import { useAuth } from "@/features/auth/auth-provider";
import {
  isAppleLinkAvailable,
  linkApple,
  linkedProviders,
  linkGoogle,
  type LinkProvider,
  type LinkResult,
} from "@/features/auth/link-identity";
import { setSoundEnabled, useSoundEnabled } from "@/features/settings/sound-setting";
import { colors, radius, spacing } from "@/theme";

const PROVIDER_NAMES: Record<LinkProvider, string> = { apple: "Apple", google: "Google" };

export default function SettingsScreen() {
  const { t } = useTranslation();
  const auth = useAuth();
  const user = auth.status === "signed-in" ? auth.session.user : null;
  const linked = linkedProviders(user?.identities);
  const [appleAvailable, setAppleAvailable] = useState(false);
  const soundOn = useSoundEnabled();

  useEffect(() => {
    void isAppleLinkAvailable().then(setAppleAvailable);
  }, []);

  const link = useMutation({
    mutationFn: async (provider: LinkProvider): Promise<LinkResult> =>
      provider === "apple" ? linkApple() : linkGoogle(),
    onSuccess: (result, provider) => {
      const name = PROVIDER_NAMES[provider];
      if (result.ok) Alert.alert(t("settings.linkedTitle"), t("settings.linkedBody", { provider: name }));
      else if (!result.cancelled) Alert.alert(t("settings.linkFailed", { provider: name }), result.error);
    },
  });

  const renderProvider = (provider: LinkProvider) =>
    linked.has(provider) ? (
      <View key={provider} style={styles.linkedRow}>
        <SymbolView name={{ ios: "checkmark.seal.fill", android: "verified" }} size={20} tintColor={colors.success} />
        <AppText>{t("settings.linkedProvider", { provider: PROVIDER_NAMES[provider] })}</AppText>
      </View>
    ) : (
      <Button
        key={provider}
        variant={provider === "apple" ? "primary" : "secondary"}
        title={t("settings.linkWith", { provider: PROVIDER_NAMES[provider] })}
        icon={
          provider === "apple" ? (
            <SymbolView name={{ ios: "apple.logo" }} size={18} tintColor={colors.textOnNavy} />
          ) : (
            <SymbolView name={{ ios: "g.circle.fill", android: "login" }} size={18} tintColor={colors.navy} />
          )
        }
        loading={link.isPending && link.variables === provider}
        disabled={link.isPending}
        onPress={() => link.mutate(provider)}
      />
    );

  return (
    <Screen scroll edges={["bottom"]}>
      <View style={styles.section}>
        <AppText variant="label">{t("settings.linkSection")}</AppText>
        <AppText variant="caption">
          {user?.is_anonymous ? t("settings.guestHint") : t("settings.linkedHint")}
        </AppText>
        <View style={styles.buttons}>
          {appleAvailable || linked.has("apple") ? renderProvider("apple") : null}
          {renderProvider("google")}
        </View>
      </View>

      <View style={styles.section}>
        <AppText variant="label">{t("settings.soundSection")}</AppText>
        <View style={styles.switchRow}>
          <View style={styles.switchText}>
            <AppText>{t("settings.soundLabel")}</AppText>
            <AppText variant="caption">{t("settings.soundHint")}</AppText>
          </View>
          <Switch
            value={soundOn}
            onValueChange={setSoundEnabled}
            trackColor={{ true: colors.gold, false: colors.surfaceSunken }}
            accessibilityLabel={t("settings.soundLabel")}
          />
        </View>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  section: {
    gap: spacing.md,
    padding: spacing.lg,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  buttons: { gap: spacing.md, marginTop: spacing.sm },
  linkedRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm, minHeight: 44 },
  switchRow: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  switchText: { flex: 1, gap: 2 },
});
