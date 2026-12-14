import { Image, type ImageSource } from "expo-image";
import { router } from "expo-router";
import { SymbolView } from "expo-symbols";
import { useTranslation } from "react-i18next";
import { Pressable, StyleSheet, View } from "react-native";

import { useJourney } from "@/api/journey";
import { useProfile, useRating } from "@/api/profile";
import { AppText } from "@/components/app-text";
import { Button } from "@/components/button";
import { Card } from "@/components/card";
import { Chunky } from "@/components/chunky";
import { Screen } from "@/components/screen";
import { useAuth } from "@/features/auth/auth-provider";
import { colors, playFonts, radius, spacing } from "@/theme";

const PORTRAIT: ImageSource = require("../../assets/settings/profile-lisa.png");
const STREAK_ICON: ImageSource = require("../../assets/icons/icon-streak.png");
const COIN_ICON: ImageSource = require("../../assets/icons/icon-art-pen.png");

const goToSettings = () => router.push("/settings");

export default function ProfileScreen() {
  const { t } = useTranslation();
  const auth = useAuth();
  const user = auth.status === "signed-in" ? auth.session.user : null;
  const profile = useProfile(user?.id ?? null).data;
  const rating = useRating(user?.id ?? null).data;
  // The map's numbers, from the cached get_journey: hidden until it has loaded once.
  const player = useJourney().data?.player;

  return (
    <Screen scroll edges={["top"]}>
      <View style={styles.header}>
        <AppText variant="hero" accessibilityRole="header">
          {t("profile.title")}
        </AppText>
        <Chunky
          color={colors.violet}
          edgeColor={colors.violetEdge}
          depth={4}
          radius={GEAR_SIZE / 2}
          onPress={goToSettings}
          accessibilityLabel={t("profile.settings")}
          hitSlop={6}
          faceStyle={styles.gear}
        >
          <SymbolView name={{ ios: "gearshape.fill", android: "settings" }} size={26} tintColor={colors.text} />
        </Chunky>
      </View>

      <Card style={styles.card}>
        <Arches />
        <View style={styles.eyebrow}>
          <View style={styles.rule} />
          <AppText variant="label">{t("profile.eyebrow")}</AppText>
          <View style={styles.rule} />
        </View>

        <Image source={PORTRAIT} style={styles.portrait} contentFit="contain" accessible={false} />

        <Pressable
          onPress={goToSettings}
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

        <View style={styles.account}>
          <SymbolView
            name={user?.is_anonymous ? { ios: "iphone", android: "smartphone" } : { ios: "checkmark.seal.fill", android: "verified" }}
            size={24}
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
        icon={<SymbolView name={{ ios: "gearshape.fill", android: "settings" }} size={22} tintColor={colors.text} />}
        onPress={goToSettings}
      />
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

const GEAR_SIZE = 56;
const PORTRAIT_WIDTH = 240;
const ARCH_WIDTH = 120;
const RATING_EDGE = 5;

const styles = StyleSheet.create({
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: spacing.sm },
  gear: { width: GEAR_SIZE, height: GEAR_SIZE, alignItems: "center", justifyContent: "center" },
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
  account: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    alignSelf: "stretch",
    marginTop: spacing.xs,
    padding: spacing.md,
    borderRadius: radius.lg,
    backgroundColor: colors.surfaceSunken,
  },
  accountText: { flexShrink: 1, fontSize: 15, lineHeight: 20 },
  stats: { flexDirection: "row", gap: spacing.md },
  stat: { flex: 1, flexDirection: "row", alignItems: "center", gap: spacing.md, paddingVertical: spacing.lg, paddingHorizontal: spacing.md },
  statIcon: { width: 48, height: 48 },
  statText: { flex: 1 },
  statValue: { fontFamily: playFonts.heading, fontSize: 30, lineHeight: 34, color: colors.text, fontVariant: ["tabular-nums"] },
});
