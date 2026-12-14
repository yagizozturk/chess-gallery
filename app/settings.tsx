import { useMutation } from "@tanstack/react-query";
import { router } from "expo-router";
import { SymbolView } from "expo-symbols";
import { Image, type ImageSource } from "expo-image";
import { type ReactNode, useEffect, useState } from "react";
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
import { boardColors, colors, playColors, playFonts, radius, spacing } from "@/theme";

const KNIGHT: ImageSource = require("../assets/level/level-knight.png");
// The left column's icons and the board tile share one width, so the rows' text lines up.
const ICON_SIZE = 46;
const SLAB_COLS = 6;
const SLAB_SQUARE = 25;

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
      <Card style={styles.accountCard}>
        <AccountBadge />
        <AppText variant="title" style={styles.center}>
          {user?.is_anonymous ? t("settings.accountTitle") : t("settings.accountLinkedTitle")}
        </AppText>
        <AppText style={[styles.hint, styles.center]}>
          {user?.is_anonymous ? t("settings.guestHint") : t("settings.linkedHint")}
        </AppText>
        <View style={styles.buttons}>
          {appleAvailable || linked.has("apple") ? renderProvider("apple") : null}
          {renderProvider("google")}
        </View>
      </Card>

      <NameCard />

      <Card>
        <SwitchRow
          icon={<SymbolView name={{ ios: "speaker.wave.2.fill", android: "volume_up" }} size={34} tintColor={colors.accent} />}
          section={t("settings.soundSection")}
          label={t("settings.soundLabel")}
          hint={t("settings.soundHint")}
          value={soundOn}
          onChange={setSoundEnabled}
        />
      </Card>

      <Card>
        <SwitchRow
          icon={<CheckerTile />}
          section={t("settings.boardSection")}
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
        <View style={styles.icon}>
          <SymbolView name={{ ios: "doc.text.fill", android: "description" }} size={30} tintColor={colors.accent} />
        </View>
        <AppText style={[styles.rowTitle, styles.linkText]}>{t("licenses.title")}</AppText>
        <SymbolView name={{ ios: "chevron.right", android: "chevron_right" }} size={18} weight="semibold" tintColor={colors.accent} />
      </Pressable>
    </Screen>
  );
}

type SwitchRowProps = {
  icon: ReactNode;
  section: string;
  label: string;
  hint: string;
  value: boolean;
  onChange: (next: boolean) => void;
};

function SwitchRow({ icon, section, label, hint, value, onChange }: SwitchRowProps) {
  return (
    <View style={styles.switchRow}>
      <View style={styles.icon}>{icon}</View>
      <View style={styles.switchText}>
        <AppText variant="label">{section}</AppText>
        <AppText style={styles.rowTitle}>{label}</AppText>
        <AppText style={styles.hint}>{hint}</AppText>
      </View>
      <View style={styles.switchBox}>
        <Switch
          value={value}
          onValueChange={onChange}
          trackColor={{ true: colors.violet, false: colors.surfaceSunken }}
          ios_backgroundColor={colors.surfaceSunken}
          thumbColor={playColors.cream}
          accessibilityLabel={label}
        />
      </View>
    </View>
  );
}

/** The login card's picture: the knight on a violet checkered slab, a gold shield with a tick, two sparkles. */
function AccountBadge() {
  return (
    <View style={styles.badge} accessible={false} importantForAccessibility="no-hide-descendants">
      <SymbolView name={{ ios: "sparkle", android: "auto_awesome" }} size={22} tintColor={colors.violet} style={styles.sparkleLeft} />
      <SymbolView name={{ ios: "sparkle", android: "auto_awesome" }} size={20} tintColor={colors.violet} style={styles.sparkleRight} />
      <View style={styles.slabEdge}>
        <View style={styles.slab}>
          {Array.from({ length: SLAB_COLS }, (_, i) => (
            <View key={i} style={[styles.slabSquare, { backgroundColor: i % 2 ? boardColors.dark : boardColors.light }]} />
          ))}
        </View>
      </View>
      <Image source={KNIGHT} style={styles.knight} contentFit="contain" />
      <View style={styles.shield}>
        <SymbolView name={{ ios: "shield.fill", android: "shield" }} size={50} tintColor={colors.gold} />
        <SymbolView name={{ ios: "checkmark", android: "check" }} size={20} weight="black" tintColor={colors.onYellow} style={styles.tick} />
      </View>
    </View>
  );
}

/** The board row's icon: a small violet checkerboard in a cream frame. */
function CheckerTile() {
  return (
    <View style={styles.tile}>
      {Array.from({ length: 9 }, (_, i) => (
        <View key={i} style={[styles.tileSquare, { backgroundColor: i % 2 ? boardColors.light : boardColors.dark }]} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  accountCard: { alignItems: "stretch", paddingTop: spacing.md, paddingBottom: spacing.xl },
  center: { textAlign: "center" },
  hint: { fontFamily: playFonts.body, fontSize: 15, lineHeight: 20, color: colors.accent },
  rowTitle: { fontFamily: playFonts.heading, fontSize: 22, lineHeight: 28, color: colors.text },
  buttons: { gap: spacing.md, marginTop: spacing.sm },
  linkedRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm, minHeight: 44 },
  switchRow: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  switchText: { flex: 1, gap: 2 },
  // The switch sits in its own box, centred against the text: on its own it rides at the top of the row.
  switchBox: { alignSelf: "stretch", justifyContent: "center" },
  icon: { width: ICON_SIZE, alignItems: "center", justifyContent: "center" },
  badge: { alignSelf: "center", width: 220, height: 160, alignItems: "center", justifyContent: "flex-end" },
  sparkleLeft: { position: "absolute", left: 22, top: 22 },
  sparkleRight: { position: "absolute", right: 22, top: 58 },
  slabEdge: {
    width: SLAB_COLS * SLAB_SQUARE,
    borderRadius: radius.md,
    paddingBottom: 7,
    backgroundColor: colors.violetEdge,
    overflow: "hidden",
  },
  slab: { flexDirection: "row", height: 34, borderRadius: radius.md, overflow: "hidden" },
  slabSquare: { width: SLAB_SQUARE, height: "100%" },
  knight: { position: "absolute", bottom: 14, width: 150, height: 150 },
  shield: { position: "absolute", right: 50, bottom: 12, alignItems: "center", justifyContent: "center" },
  tick: { position: "absolute" },
  tile: {
    width: ICON_SIZE,
    height: ICON_SIZE,
    flexDirection: "row",
    flexWrap: "wrap",
    borderRadius: radius.sm,
    borderWidth: 3,
    borderColor: playColors.cream,
    overflow: "hidden",
  },
  tileSquare: { width: "33.333%", height: "33.333%" },
  linkRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.xl,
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
