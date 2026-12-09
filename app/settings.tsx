import { useMutation } from "@tanstack/react-query";
import { SymbolView } from "expo-symbols";
import { useEffect, useState } from "react";
import { Alert, StyleSheet, View } from "react-native";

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
import { colors, radius, spacing } from "@/theme";

const PROVIDER_NAMES: Record<LinkProvider, string> = { apple: "Apple", google: "Google" };

export default function SettingsScreen() {
  const auth = useAuth();
  const user = auth.status === "signed-in" ? auth.session.user : null;
  const linked = linkedProviders(user?.identities);
  const [appleAvailable, setAppleAvailable] = useState(false);

  useEffect(() => {
    void isAppleLinkAvailable().then(setAppleAvailable);
  }, []);

  const link = useMutation({
    mutationFn: async (provider: LinkProvider): Promise<LinkResult> =>
      provider === "apple" ? linkApple() : linkGoogle(),
    onSuccess: (result, provider) => {
      if (result.ok) Alert.alert("Hesap bağlandı", `${PROVIDER_NAMES[provider]} hesabın bağlandı.`);
      else if (!result.cancelled) Alert.alert(`${PROVIDER_NAMES[provider]} bağlanamadı`, result.error);
    },
  });

  const renderProvider = (provider: LinkProvider) =>
    linked.has(provider) ? (
      <View key={provider} style={styles.linkedRow}>
        <SymbolView name="checkmark.seal.fill" size={20} tintColor={colors.success} />
        <AppText>{PROVIDER_NAMES[provider]} bağlı</AppText>
      </View>
    ) : (
      <Button
        key={provider}
        variant={provider === "apple" ? "primary" : "secondary"}
        title={`${PROVIDER_NAMES[provider]} ile bağla`}
        icon={
          provider === "apple" ? (
            <SymbolView name="apple.logo" size={18} tintColor={colors.textOnNavy} />
          ) : (
            <SymbolView name="g.circle.fill" size={18} tintColor={colors.navy} />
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
        <AppText variant="label">Hesabını bağla</AppText>
        <AppText variant="caption">
          {user?.is_anonymous
            ? "Şu an misafir olarak oynuyorsun. Hesabını bağlarsan ilerlemen başka cihazlarda da seninle gelir."
            : "Hesabın bağlı; ilerlemen güvende."}
        </AppText>
        <View style={styles.buttons}>
          {appleAvailable || linked.has("apple") ? renderProvider("apple") : null}
          {renderProvider("google")}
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
});
