import { useMutation } from "@tanstack/react-query";
import { router } from "expo-router";
import { SymbolView } from "expo-symbols";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Alert, Pressable, StyleSheet, Switch, View } from "react-native";

import { AppText } from "@/components/app-text";
import { Button } from "@/components/button";
import { Card, CARD_EDGE } from "@/components/card";
import { Screen } from "@/components/screen";
import { ScreenHeader } from "@/components/screen-header";
import { useAuth } from "@/features/auth/auth-provider";
import {
  isAppleLinkAvailable,
  linkApple,
  linkedProviders,
  linkGoogle,
  type LinkProvider,
  type LinkResult,
} from "@/features/auth/link-identity";
import { NameCard } from "@/features/settings/name-card";
import { setCoordinatesShown, useCoordinatesShown } from "@/features/settings/coordinates-setting";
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
  const coordinatesShown = useCoordinatesShown();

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
            <SymbolView name={{ ios: "apple.logo" }} size={20} tintColor={colors.onYellow} />
          ) : (
            <SymbolView name={{ ios: "g.circle.fill", android: "login" }} size={20} tintColor={colors.text} />
          )
        }
        loading={link.isPending && link.variables === provider}
        disabled={link.isPending}
        onPress={() => link.mutate(provider)}
      />
    );

  return (
    <Screen scroll header={<ScreenHeader title={t("settings.title")} />}>
      <NameCard />

      <Card>
        <AppText variant="label">{t("settings.linkSection")}</AppText>
        <AppText variant="caption">
          {user?.is_anonymous ? t("settings.guestHint") : t("settings.linkedHint")}
        </AppText>
        <View style={styles.buttons}>
          {appleAvailable || linked.has("apple") ? renderProvider("apple") : null}
          {renderProvider("google")}
        </View>
      </Card>

      <Card>
        <AppText variant="label">{t("settings.soundSection")}</AppText>
        <SwitchRow label={t("settings.soundLabel")} hint={t("settings.soundHint")} value={soundOn} onChange={setSoundEnabled} />
      </Card>

      <Card>
        <AppText variant="label">{t("settings.boardSection")}</AppText>
        <SwitchRow
          label={t("settings.coordinatesLabel")}
          hint={t("settings.coordinatesHint")}
          value={coordinatesShown}
          onChange={setCoordinatesShown}
        />
      </Card>

      <Pressable
        style={({ pressed }) => [styles.linkRow, pressed && styles.pressed]}
        onPress={() => router.push("/licenses")}
        accessibilityRole="button"
        accessibilityLabel={t("licenses.title")}
      >
        <SymbolView name={{ ios: "doc.text.fill", android: "description" }} size={20} tintColor={colors.accent} />
        <AppText style={styles.linkText}>{t("licenses.title")}</AppText>
        <SymbolView name={{ ios: "chevron.right", android: "chevron_right" }} size={14} tintColor={colors.textMuted} />
      </Pressable>
    </Screen>
  );
}

function SwitchRow({ label, hint, value, onChange }: { label: string; hint: string; value: boolean; onChange: (next: boolean) => void }) {
  return (
    <View style={styles.switchRow}>
      <View style={styles.switchText}>
        <AppText>{label}</AppText>
        <AppText variant="caption">{hint}</AppText>
      </View>
      <Switch
        value={value}
        onValueChange={onChange}
        trackColor={{ true: colors.violet, false: colors.surfaceSunken }}
        ios_backgroundColor={colors.surfaceSunken}
        thumbColor={colors.text}
        accessibilityLabel={label}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  buttons: { gap: spacing.sm, marginTop: spacing.xs },
  linkedRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm, minHeight: 44 },
  switchRow: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  switchText: { flex: 1, gap: 2 },
  linkRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    padding: spacing.lg,
    borderRadius: radius.xl,
    borderWidth: 1.5,
    borderColor: colors.border,
    borderBottomWidth: CARD_EDGE,
    borderBottomColor: colors.cardEdge,
    backgroundColor: colors.surface,
  },
  linkText: { flex: 1 },
  pressed: { backgroundColor: colors.surfacePressed },
});
