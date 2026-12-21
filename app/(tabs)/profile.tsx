import { Image, type ImageSource } from "expo-image";
import { SymbolView } from "expo-symbols";
import { useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, StyleSheet, View } from "react-native";

import { useJourney } from "@/api/journey";
import { useProfile, useRating } from "@/api/profile";
import { AppText } from "@/components/app-text";
import { Card } from "@/components/card";
import { Screen } from "@/components/screen";
import { AccountCard } from "@/features/auth/account-card";
import { useAuth } from "@/features/auth/auth-provider";
import { DeleteAccountCard } from "@/features/auth/delete-account-card";
import { DayStreakPreview } from "@/features/puzzle/day-streak-preview";
import { SignOutButton } from "@/features/auth/sign-out-button";
import { NameCard, type NameInput } from "@/features/settings/name-card";
import { SettingsCards } from "@/features/settings/settings-cards";
import { withButtonSound } from "@/features/sound/button-sound";
import { colors, playFonts, radius, spacing } from "@/theme";

const PORTRAIT: ImageSource = require("../../assets/settings/profile-lisa.png");
const STREAK_ICON: ImageSource = require("../../assets/icons/icon-streak.png");
const COIN_ICON: ImageSource = require("../../assets/icons/icon-art-pen.png");

export default function ProfileScreen() {
  const { t } = useTranslation();
  const auth = useAuth();
  const user = auth.status === "signed-in" ? auth.session.user : null;
  const profile = useProfile(user?.id ?? null).data;
  const rating = useRating(user?.id ?? null).data;
  // The map's numbers, from the cached get_journey: hidden until it has loaded once.
  const player = useJourney().data?.player;
  // The name (with its pencil) opens the username field further down.
  const nameInput = useRef<NameInput>(null);
  // A tap on the day streak plays the day streak screen again (it only comes once a day).
  const [streakPreview, setStreakPreview] = useState(false);

  // The settings live here, under the account cards: there is no Settings screen.
  return (
    <Screen scroll edges={["top"]}>
      <AppText variant="hero" accessibilityRole="header" style={styles.header}>
        {t("profile.title")}
      </AppText>

      <Card style={styles.card}>
        <Arches />
        <View style={styles.eyebrow}>
          <View style={styles.rule} />
          <AppText variant="label">{t("profile.eyebrow")}</AppText>
          <View style={styles.rule} />
        </View>

        <Image source={PORTRAIT} style={styles.portrait} contentFit="contain" accessible={false} />

        <Pressable
          onPress={withButtonSound(() => nameInput.current?.focus())}
          style={({ pressed }) => [styles.name, pressed && styles.pressed]}
          accessibilityRole="button"
          accessibilityHint={t("profile.editName")}
        >
          <AppText variant="title" style={styles.nameText} numberOfLines={1} adjustsFontSizeToFit>
            {profile?.display_name ?? t("profile.unnamed")}
          </AppText>
          <SymbolView name={{ ios: "pencil", android: "edit" }} size={22} weight="bold" tintColor={colors.accent} />
        </Pressable>

        {rating != null ? (
          <View style={styles.ratingEdge}>
            <View style={styles.rating}>
              <SymbolView name={{ ios: "star.fill", android: "star" }} size={26} tintColor={colors.gold} />
              <AppText style={styles.ratingText}>{t("profile.rating", { rating })}</AppText>
            </View>
          </View>
        ) : null}

        <SignOutButton style={styles.signOut} />
      </Card>

      {player ? (
        <View style={styles.stats}>
          <Stat icon={STREAK_ICON} value={player.day_streak} label={t("profile.dayStreak")} onPress={() => setStreakPreview(true)} />
          <Stat icon={COIN_ICON} value={player.coins} label={t("profile.coins")} />
        </View>
      ) : null}

      <AccountCard />
      <NameCard inputRef={nameInput} />

      <AppText variant="title" accessibilityRole="header" style={styles.section}>
        {t("profile.settings")}
      </AppText>
      <SettingsCards />

      <DeleteAccountCard />

      <DayStreakPreview visible={streakPreview} count={player?.day_streak ?? 0} onClose={() => setStreakPreview(false)} />
    </Screen>
  );
}

/** The museum behind the portrait: two faint arches on their columns, cut by the card's sides. */
function Arches() {
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <View style={[styles.arch, styles.archLeft]} />
      <View style={[styles.arch, styles.archRight]} />
    </View>
  );
}

type StatProps = { icon: ImageSource; value: number; label: string; onPress?: () => void };

function Stat({ icon, value, label, onPress }: StatProps) {
  const card = (
    <Card style={onPress ? styles.statCard : [styles.statCard, styles.statBox]}>
      <Image source={icon} style={styles.statIcon} contentFit="contain" />
      <View style={styles.statText} accessible accessibilityLabel={`${label}: ${value}`}>
        <AppText style={styles.statValue}>{value}</AppText>
        <AppText variant="caption" numberOfLines={1}>
          {label}
        </AppText>
      </View>
    </Card>
  );
  if (!onPress) return card;
  return (
    <Pressable
      onPress={withButtonSound(onPress)}
      style={({ pressed }) => [styles.statBox, pressed && styles.pressed]}
      accessibilityRole="button"
      accessibilityLabel={`${label}: ${value}`}
    >
      {card}
    </Pressable>
  );
}

const PORTRAIT_WIDTH = 240;
const ARCH_WIDTH = 120;
const RATING_EDGE = 5;

const styles = StyleSheet.create({
  header: { marginTop: spacing.sm },
  // "Settings" over the settings' cards, a little apart from the account ones above.
  section: { marginTop: spacing.md },
  card: { alignItems: "center", gap: spacing.md, paddingTop: spacing.lg, overflow: "hidden" },
  arch: {
    position: "absolute",
    top: 100,
    width: ARCH_WIDTH,
    height: 120,
    borderWidth: 14,
    borderBottomWidth: 0,
    borderTopLeftRadius: ARCH_WIDTH / 2,
    borderTopRightRadius: ARCH_WIDTH / 2,
    borderColor: colors.border,
    opacity: 0.4,
  },
  archLeft: { left: -ARCH_WIDTH / 3 },
  archRight: { right: -ARCH_WIDTH / 3 },
  eyebrow: { flexDirection: "row", alignItems: "center", gap: spacing.md, alignSelf: "stretch", paddingHorizontal: spacing.lg },
  rule: { flex: 1, height: 2, borderRadius: 1, backgroundColor: colors.violet },
  portrait: { width: PORTRAIT_WIDTH, aspectRatio: 400 / 267 },
  name: { flexDirection: "row", alignItems: "center", gap: spacing.sm, maxWidth: "100%" },
  nameText: { flexShrink: 1, fontSize: 32, lineHeight: 38 },
  pressed: { opacity: 0.7 },
  ratingEdge: { alignSelf: "stretch", marginHorizontal: spacing.lg, borderRadius: radius.pill, paddingBottom: RATING_EDGE, backgroundColor: colors.violetEdge },
  rating: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.sm,
    minHeight: 52,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.pill,
    backgroundColor: colors.violet,
  },
  ratingText: { fontFamily: playFonts.heading, fontSize: 22, lineHeight: 28, color: colors.text, fontVariant: ["tabular-nums"] },
  signOut: { alignSelf: "stretch", marginHorizontal: spacing.lg },
  stats: { flexDirection: "row", gap: spacing.md },
  // Half of the row each: the card itself, or the pressable around it.
  statBox: { flex: 1 },
  statCard: { flexDirection: "row", alignItems: "center", gap: spacing.md, paddingVertical: spacing.lg, paddingHorizontal: spacing.md },
  statIcon: { width: 48, height: 48 },
  statText: { flex: 1 },
  statValue: { fontFamily: playFonts.heading, fontSize: 30, lineHeight: 34, color: colors.text, fontVariant: ["tabular-nums"] },
});
