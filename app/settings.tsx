import { router } from "expo-router";
import { SymbolView } from "expo-symbols";
import { Image, type ImageSource } from "expo-image";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, StyleSheet, Switch, View } from "react-native";

import { AppText } from "@/components/app-text";
import { Card } from "@/components/card";
import { Screen } from "@/components/screen";
import { ScreenHeader } from "@/components/screen-header";
import { AccountButtons } from "@/features/auth/account-buttons";
import { linkedProviders, providerEmail } from "@/features/auth/account-rules";
import { useAuth } from "@/features/auth/auth-provider";
import { PROVIDER_NAMES } from "@/features/auth/credentials";
import { DeleteAccountCard } from "@/features/auth/delete-account-card";
import { PieceArt } from "@/features/puzzle/board/piece-art";
import { setBoardEffects, useBoardEffects } from "@/features/settings/board-effects-setting";
import { setBoardTheme, useBoardTheme } from "@/features/settings/board-theme-setting";
import { NameCard } from "@/features/settings/name-card";
import { usePieceSet } from "@/features/settings/piece-set-setting";
import { setCoordinatesShown, useCoordinatesShown } from "@/features/settings/coordinates-setting";
import { setSoundEnabled, useSoundEnabled } from "@/features/settings/sound-setting";
import { withButtonSound } from "@/features/sound/button-sound";
import { boardThemes, type BoardTheme, colors, playColors, playFonts, radius, spacing } from "@/theme";

// The login card's picture: the knight on a violet slab with a gold shield.
const ACCOUNT_PICTURE: ImageSource = require("../assets/settings/settings-knight.png");
// The left column's icons and the board tile share one width, so the rows' text lines up.
const ICON_SIZE = 46;

export default function SettingsScreen() {
  const { t } = useTranslation();
  const auth = useAuth();
  const user = auth.status === "signed-in" ? auth.session.user : null;
  const linked = linkedProviders(user?.identities);
  const soundOn = useSoundEnabled();
  const coordinatesShown = useCoordinatesShown();
  const boardEffects = useBoardEffects();

  return (
    <Screen scroll header={<ScreenHeader title={t("settings.title")} />}>
      <Card style={styles.accountCard}>
        <Image source={ACCOUNT_PICTURE} style={styles.picture} contentFit="contain" accessible={false} />
        <AppText variant="title" style={styles.center}>
          {user?.is_anonymous ? t("settings.accountTitle") : t("settings.accountLinkedTitle")}
        </AppText>
        <AppText style={[styles.hint, styles.center]}>
          {user?.is_anonymous ? t("settings.guestHint") : t("settings.linkedHint")}
        </AppText>
        {linked.map((provider) => {
          const email = providerEmail(user?.identities, provider);
          return (
            <View key={provider} style={styles.linkedRow}>
              <SymbolView name={{ ios: "checkmark.seal.fill", android: "verified" }} size={20} tintColor={colors.success} />
              <View style={styles.linkedText}>
                <AppText>{t("account.linkedWith", { provider: PROVIDER_NAMES[provider] })}</AppText>
                {email ? <AppText style={styles.hint}>{email}</AppText> : null}
              </View>
            </View>
          );
        })}
        {/* A guest saves the account here; a saved account can add the other provider. */}
        <AccountButtons exclude={linked} />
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
        <BoardThemePicker />
      </Card>

      <PieceSetCard />

      <Card>
        <SwitchRow
          icon={<SymbolView name={{ ios: "sparkles", android: "auto_awesome" }} size={34} tintColor={colors.accent} />}
          section={t("settings.effectsSection")}
          label={t("settings.effectsLabel")}
          hint={t("settings.effectsHint")}
          value={boardEffects}
          onChange={setBoardEffects}
        />
      </Card>

      {/* A Card, so the dark edge is a layer under the face: a bottom border in another colour made a seam on the corners. */}
      <Card style={styles.linkCard}>
        <Pressable
          style={({ pressed }) => [styles.linkRow, pressed && styles.pressed]}
          onPress={withButtonSound(() => router.push("/licenses"))}
          accessibilityRole="button"
          accessibilityLabel={t("licenses.title")}
        >
          <View style={styles.icon}>
            <SymbolView name={{ ios: "doc.text.fill", android: "description" }} size={30} tintColor={colors.accent} />
          </View>
          <AppText style={[styles.rowTitle, styles.linkText]}>{t("licenses.title")}</AppText>
          <SymbolView name={{ ios: "chevron.right", android: "chevron_right" }} size={18} weight="semibold" tintColor={colors.accent} />
        </Pressable>
      </Card>

      <DeleteAccountCard />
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

/** The board row's icon: a small checkerboard in the picked colours, in a cream frame. */
function CheckerTile() {
  const theme = useBoardTheme();
  return (
    <View style={styles.tile}>
      {Array.from({ length: 9 }, (_, i) => (
        <View key={i} style={[styles.tileSquare, { backgroundColor: i % 2 ? theme.light : theme.dark }]} />
      ))}
    </View>
  );
}

const SWATCHES_PER_ROW = 5;

/** Board colour (specs/021-board-themes): the themes as small 2x2 boards in their frames, five to a row; the picked one in gold. */
function BoardThemePicker() {
  const { t } = useTranslation();
  const picked = useBoardTheme();
  const rows: BoardTheme[][] = [];
  for (let i = 0; i < boardThemes.length; i += SWATCHES_PER_ROW) rows.push(boardThemes.slice(i, i + SWATCHES_PER_ROW));
  return (
    <View style={styles.themes}>
      <View style={styles.themesHeader}>
        <AppText style={styles.hint}>{t("settings.boardThemeLabel")}</AppText>
        <AppText style={styles.themeName}>{t(`settings.boardThemes.${picked.id}`)}</AppText>
      </View>
      {rows.map((row, index) => (
        <View key={index} style={styles.swatchRow}>
          {row.map((theme) => {
            const selected = theme.id === picked.id;
            return (
              <Pressable
                key={theme.id}
                testID={`board-theme-${theme.id}`}
                style={({ pressed }) => [styles.swatch, selected && styles.swatchSelected, pressed && styles.swatchPressed]}
                onPress={withButtonSound(() => setBoardTheme(theme.id))}
                accessibilityRole="radio"
                accessibilityState={{ checked: selected }}
                accessibilityLabel={t(`settings.boardThemes.${theme.id}`)}
              >
                <View style={[styles.swatchBoard, { borderColor: theme.frame }]}>
                  {[0, 1, 2, 3].map((i) => (
                    <View
                      key={i}
                      style={[styles.swatchSquare, { backgroundColor: (i === 0 || i === 3) ? theme.light : theme.dark }]}
                    />
                  ))}
                </View>
              </Pressable>
            );
          })}
        </View>
      ))}
    </View>
  );
}

/**
 * Pieces (specs/028-piece-sets), a card of its own: the picked set's knight on a light square, the set's
 * name and a chevron; the whole card opens the piece set screen.
 */
function PieceSetCard() {
  const { t } = useTranslation();
  const set = usePieceSet();
  const theme = useBoardTheme();
  const section = t("settings.piecesLabel");
  const name = t(`settings.pieceSets.${set.id}`);
  return (
    <Card style={styles.linkCard}>
      <Pressable
        testID="piece-set-link"
        style={({ pressed }) => [styles.pieceRow, pressed && styles.pressed]}
        onPress={withButtonSound(() => router.push("/pieces"))}
        accessibilityRole="button"
        accessibilityLabel={`${section}: ${name}`}
      >
        <View style={[styles.tile, { backgroundColor: theme.light }]}>
          <PieceArt type="n" color="w" size={ICON_SIZE - 6} />
        </View>
        <View style={styles.switchText}>
          <AppText variant="label">{section}</AppText>
          <AppText style={styles.rowTitle}>{name}</AppText>
          <AppText style={styles.hint}>{t("settings.piecesHint")}</AppText>
        </View>
        <SymbolView name={{ ios: "chevron.right", android: "chevron_right" }} size={18} weight="semibold" tintColor={colors.accent} />
      </Pressable>
    </Card>
  );
}

const styles = StyleSheet.create({
  accountCard: { alignItems: "stretch", paddingTop: spacing.md, paddingBottom: spacing.xl },
  linkedText: { flex: 1 },
  center: { textAlign: "center" },
  hint: { fontFamily: playFonts.body, fontSize: 15, lineHeight: 20, color: colors.accent },
  rowTitle: { fontFamily: playFonts.heading, fontSize: 22, lineHeight: 28, color: colors.text },
  linkedRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm, minHeight: 44 },
  switchRow: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  switchText: { flex: 1, gap: 2 },
  // The switch sits in its own box, centred against the text: on its own it rides at the top of the row.
  switchBox: { alignSelf: "stretch", justifyContent: "center" },
  icon: { width: ICON_SIZE, alignItems: "center", justifyContent: "center" },
  picture: { alignSelf: "center", width: 240, aspectRatio: 500 / 333 },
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
  themes: {
    gap: spacing.sm,
    paddingTop: spacing.md,
    borderTopWidth: 1.5,
    borderTopColor: colors.border,
  },
  themesHeader: { flexDirection: "row", alignItems: "baseline", justifyContent: "space-between" },
  themeName: { fontFamily: playFonts.heading, fontSize: 18, lineHeight: 24, color: colors.text },
  swatchRow: { flexDirection: "row", gap: spacing.sm },
  swatch: {
    flex: 1,
    aspectRatio: 1,
    padding: 3,
    borderRadius: radius.md,
    borderWidth: 3,
    borderColor: "transparent",
  },
  swatchSelected: { borderColor: colors.yellow },
  swatchPressed: { opacity: 0.7 },
  swatchBoard: { flex: 1, flexDirection: "row", flexWrap: "wrap", borderRadius: radius.sm, borderWidth: 3, overflow: "hidden" },
  swatchSquare: { width: "50%", height: "50%" },
  // The row fills the card's face, so a press lights all of it.
  linkCard: { padding: 0, overflow: "hidden" },
  linkRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.xl,
  },
  linkText: { flex: 1 },
  // Laid out like the switch rows, padded like a card's face: the press lights the whole card.
  pieceRow: { flexDirection: "row", alignItems: "center", gap: spacing.md, padding: spacing.lg },
  pressed: { backgroundColor: colors.surfacePressed },
});
