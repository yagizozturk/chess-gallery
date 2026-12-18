import { SymbolView } from "expo-symbols";
import { useTranslation } from "react-i18next";
import { StyleSheet, View } from "react-native";

import { AppText } from "@/components/app-text";
import { Card } from "@/components/card";
import { AccountButtons, useAppleAvailable } from "@/features/auth/account-buttons";
import { linkedProviders, providerEmail } from "@/features/auth/account-rules";
import { useAuth } from "@/features/auth/auth-provider";
import { isGoogleAvailable, PROVIDER_NAMES } from "@/features/auth/credentials";
import { colors, playFonts, spacing } from "@/theme";

/**
 * The profile's account card (specs/027). A guest: "Save your account" with Apple/Google. A saved
 * account: how it signs in ("Linked with Apple") and the other provider to add; its Log out is in the
 * visitor card (SignOutButton). With nothing to show it is left out.
 */
export function AccountCard() {
  const { t } = useTranslation();
  const auth = useAuth();
  const user = auth.status === "signed-in" ? auth.session.user : null;
  const apple = useAppleAvailable();
  if (!user) return null;

  if (user.is_anonymous) {
    return (
      <Card>
        <AppText variant="label">{t("account.section")}</AppText>
        <View style={styles.row}>
          <SymbolView name={{ ios: "iphone", android: "smartphone" }} size={26} tintColor={colors.textMuted} />
          <View style={styles.text}>
            <AppText style={styles.title}>{t("account.guestTitle")}</AppText>
            <AppText style={styles.hint}>{t("account.guestHint")}</AppText>
          </View>
        </View>
        <AccountButtons />
      </Card>
    );
  }

  const linked = linkedProviders(user.identities);
  const canAdd = (apple && !linked.includes("apple")) || (isGoogleAvailable() && !linked.includes("google"));
  if (linked.length === 0 && !canAdd) return null;
  return (
    <Card>
      <AppText variant="label">{t("account.section")}</AppText>
      {linked.map((provider) => {
        const email = providerEmail(user.identities, provider);
        return (
          <View key={provider} style={styles.row}>
            <SymbolView name={{ ios: "checkmark.seal.fill", android: "verified" }} size={26} tintColor={colors.success} />
            <View style={styles.text}>
              <AppText style={styles.title}>{t("account.linkedWith", { provider: PROVIDER_NAMES[provider] })}</AppText>
              {email ? <AppText style={styles.hint}>{email}</AppText> : null}
            </View>
          </View>
        );
      })}
      {/* The other provider can be added too: then either one signs in. */}
      <AccountButtons exclude={linked} />
    </Card>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  text: { flex: 1, gap: 2 },
  title: { fontFamily: playFonts.heading, fontSize: 20, lineHeight: 26, color: colors.text },
  hint: { fontFamily: playFonts.body, fontSize: 15, lineHeight: 20, color: colors.accent },
});
