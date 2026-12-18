import { SymbolView } from "expo-symbols";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Alert, type StyleProp, type ViewStyle, View } from "react-native";

import { Button } from "@/components/button";
import { signOut } from "@/features/auth/account";
import { useAuth } from "@/features/auth/auth-provider";
import { colors } from "@/theme";

/**
 * "Log out" in the profile's visitor card, a coral red button (specs/027), asked once before it acts.
 * Not for a guest: logging out would lose everything.
 */
export function SignOutButton({ style }: { style?: StyleProp<ViewStyle> }) {
  const { t } = useTranslation();
  const auth = useAuth();
  const [leaving, setLeaving] = useState(false);
  const user = auth.status === "signed-in" ? auth.session.user : null;
  if (!user || user.is_anonymous) return null;

  const confirm = () =>
    Alert.alert(t("account.signOutTitle"), t("account.signOutBody"), [
      { text: t("common.cancel"), style: "cancel" },
      {
        text: t("account.signOut"),
        style: "destructive",
        onPress: () => {
          setLeaving(true);
          void signOut().finally(() => setLeaving(false));
        },
      },
    ]);

  return (
    <View style={style}>
      <Button
        variant="danger"
        title={t("account.signOut")}
        loading={leaving}
        onPress={confirm}
        icon={<SymbolView name={{ ios: "rectangle.portrait.and.arrow.right", android: "logout" }} size={22} weight="bold" tintColor={colors.text} />}
      />
    </View>
  );
}
