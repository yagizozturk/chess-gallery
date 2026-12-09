import { router } from "expo-router";
import { StyleSheet, View } from "react-native";

import { AppText } from "@/components/app-text";
import { Button } from "@/components/button";
import { GildedFrame } from "@/components/gilded-frame";
import { Screen } from "@/components/screen";
import { useProfile } from "@/api/profile";
import { useAuth } from "@/features/auth/auth-provider";
import { START_LEVELS } from "@/features/onboarding/levels";
import { spacing } from "@/theme";

export default function ProfileScreen() {
  const auth = useAuth();
  const user = auth.status === "signed-in" ? auth.session.user : null;
  const profile = useProfile(user?.id ?? null).data;
  const level = START_LEVELS.find((option) => option.value === profile?.start_level);

  return (
    <Screen scroll edges={["top"]}>
      <View style={styles.header}>
        <AppText variant="label">Ziyaretçi kartı</AppText>
        <AppText variant="hero">Profil</AppText>
      </View>
      <GildedFrame>
        <View style={styles.card}>
          <AppText variant="title">{profile?.display_name ?? "İsimsiz ziyaretçi"}</AppText>
          {level ? <AppText variant="subtitle">{level.title}</AppText> : null}
          <AppText variant="caption">
            {user?.is_anonymous ? "Misafir hesap: ilerlemen bu cihazda." : "Hesabın bağlı."}
          </AppText>
        </View>
      </GildedFrame>
      <Button title="Ayarlar" variant="secondary" onPress={() => router.push("/settings")} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { gap: spacing.xs, marginTop: spacing.sm },
  card: { gap: spacing.sm, alignItems: "center", paddingVertical: spacing.md },
});
