import { Image, type ImageSource } from "expo-image";
import { router } from "expo-router";
import { SymbolView } from "expo-symbols";
import { useTranslation } from "react-i18next";
import { StyleSheet, View } from "react-native";

import { useJourney } from "@/api/journey";
import { useProfile } from "@/api/profile";
import { AppText } from "@/components/app-text";
import { Button } from "@/components/button";
import { Card } from "@/components/card";
import { TabHeader } from "@/components/placeholder-screen";
import { Screen } from "@/components/screen";
import { useAuth } from "@/features/auth/auth-provider";
import { START_LEVELS } from "@/features/onboarding/levels";
import { colors, playFonts, spacing } from "@/theme";

const AVATAR: ImageSource = require("../../assets/icons/icon-profile.png");
const STREAK_ICON: ImageSource = require("../../assets/icons/icon-streak.png");
const COIN_ICON: ImageSource = require("../../assets/icons/icon-art-pen.png");

export default function ProfileScreen() {
  const { t } = useTranslation();
  const auth = useAuth();
  const user = auth.status === "signed-in" ? auth.session.user : null;
  const profile = useProfile(user?.id ?? null).data;
  // The map's numbers, from the cached get_journey: hidden until it has loaded once.
  const player = useJourney().data?.player;
  const level = START_LEVELS.find((option) => option === profile?.start_level);

  return (
    <Screen scroll edges={["top"]}>
      <TabHeader eyebrow={t("profile.eyebrow")} title={t("profile.title")} />

      <Card style={styles.card}>
        <View style={styles.avatar}>
          <Image source={AVATAR} style={styles.avatarIcon} contentFit="contain" />
        </View>
        <AppText variant="title" style={styles.center}>
          {profile?.display_name ?? t("profile.unnamed")}
        </AppText>
        {level ? <AppText variant="subtitle">{t(`levels.${level}.title`)}</AppText> : null}
        <View style={styles.account}>
          <SymbolView
            name={user?.is_anonymous ? { ios: "iphone", android: "smartphone" } : { ios: "checkmark.seal.fill", android: "verified" }}
            size={16}
            tintColor={user?.is_anonymous ? colors.textMuted : colors.success}
          />
          <AppText variant="caption" style={styles.accountText}>
            {user?.is_anonymous ? t("profile.guest") : t("profile.linked")}
          </AppText>
        </View>
      </Card>

      {player ? (
        <View style={styles.stats}>
          <Stat icon={STREAK_ICON} value={player.clean_streak} label={t("profile.streak")} />
          <Stat icon={COIN_ICON} value={player.coins} label={t("profile.coins")} />
        </View>
      ) : null}

      <Button
        title={t("profile.settings")}
        variant="secondary"
        icon={<SymbolView name={{ ios: "gearshape.fill", android: "settings" }} size={20} tintColor={colors.text} />}
        onPress={() => router.push("/settings")}
      />
    </Screen>
  );
}

function Stat({ icon, value, label }: { icon: ImageSource; value: number; label: string }) {
  return (
    <Card style={styles.stat}>
      <Image source={icon} style={styles.statIcon} contentFit="contain" />
      <View style={styles.statText} accessible accessibilityLabel={`${label}: ${value}`}>
        <AppText style={styles.statValue}>{value}</AppText>
        <AppText variant="caption" numberOfLines={1}>
          {label}
        </AppText>
      </View>
    </Card>
  );
}

const AVATAR_SIZE = 96;

const styles = StyleSheet.create({
  card: { alignItems: "center", gap: spacing.sm, paddingVertical: spacing.xl },
  avatar: {
    width: AVATAR_SIZE,
    height: AVATAR_SIZE,
    borderRadius: AVATAR_SIZE / 2,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: spacing.xs,
    backgroundColor: colors.surfaceSunken,
    borderWidth: 3,
    borderColor: colors.violet,
  },
  avatarIcon: { width: 76, height: 76 },
  center: { textAlign: "center" },
  account: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginTop: spacing.xs,
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: colors.surfaceSunken,
  },
  accountText: { flexShrink: 1 },
  stats: { flexDirection: "row", gap: spacing.md },
  stat: { flex: 1, flexDirection: "row", alignItems: "center", gap: spacing.sm, padding: spacing.md },
  statIcon: { width: 40, height: 40 },
  statText: { flex: 1 },
  statValue: { fontFamily: playFonts.heading, fontSize: 24, lineHeight: 28, color: colors.text, fontVariant: ["tabular-nums"] },
});
