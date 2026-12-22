import { router } from "expo-router";
import { SymbolView } from "expo-symbols";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, StyleSheet, Switch, View } from "react-native";

import { AppText } from "@/components/app-text";
import { Card } from "@/components/card";
import { PieceArt } from "@/features/puzzle/board/piece-art";
import { setBoardEffects, useBoardEffects } from "@/features/settings/board-effects-setting";
import { setBoardTheme, useBoardTheme } from "@/features/settings/board-theme-setting";
import { setCoordinatesShown, useCoordinatesShown } from "@/features/settings/coordinates-setting";
import { usePieceSet } from "@/features/settings/piece-set-setting";
import { setSoundEnabled, useSoundEnabled } from "@/features/settings/sound-setting";
import { setVoiceEnabled, useVoiceEnabled } from "@/features/settings/voice-setting";
import { withButtonSound } from "@/features/sound/button-sound";
import { setAnalyticsEnabled, useAnalyticsEnabled } from "@/lib/analytics";
import { boardThemes, type BoardTheme, colors, playColors, playFonts, radius, spacing } from "@/theme";

// The left column's icons and the board tile share one width, so the rows' text lines up.
const ICON_SIZE = 46;

/**
 * The settings, on the Profile tab (there is no Settings screen): sounds (every sound in the game, and
 * under it the Master's voice, specs/031-character-voice), the
 * board, the pieces, the effects, privacy (usage data, specs/029) and the licences.
 */
export function SettingsCards() {
  const { t } = useTranslation();
  const soundOn = useSoundEnabled();
  const voiceOn = useVoiceEnabled();
  const coordinatesShown = useCoordinatesShown();
  const boardEffects = useBoardEffects();
  const analyticsOn = useAnalyticsEnabled();

  return (
    <>
      <Card>
        <SwitchRow
          icon={<SymbolView name={{ ios: "speaker.wave.2.fill", android: "volume_up" }} size={34} tintColor={colors.accent} />}
          section={t("settings.soundSection")}
          label={t("settings.soundLabel")}
          hint={t("settings.soundHint")}
          value={soundOn}
          onChange={setSoundEnabled}
        />
        {/* Under the game sounds: with them off he is quiet whatever this says. */}
        <SwitchRow
          icon={<SymbolView name={{ ios: "person.wave.2.fill", android: "record_voice_over" }} size={32} tintColor={colors.accent} />}
          label={t("settings.voiceLabel")}
          hint={t("settings.voiceHint")}
          value={voiceOn}
          onChange={setVoiceEnabled}
          disabled={!soundOn}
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

      <Card>
        <SwitchRow
          icon={<SymbolView name={{ ios: "chart.bar.fill", android: "insights" }} size={30} tintColor={colors.accent} />}
          section={t("settings.privacySection")}
          label={t("settings.analyticsLabel")}
          hint={t("settings.analyticsHint")}
          value={analyticsOn}
          onChange={setAnalyticsEnabled}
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
    </>
  );
}

type SwitchRowProps = {
  icon: ReactNode;
  /** The card's heading; a second row in a card has none. */
  section?: string;
  label: string;
  hint: string;
  value: boolean;
  onChange: (next: boolean) => void;
  /** Greyed out: another switch turns it off for now. */
  disabled?: boolean;
};

function SwitchRow({ icon, section, label, hint, value, onChange, disabled = false }: SwitchRowProps) {
  return (
    <View style={[styles.switchRow, disabled && styles.disabled]}>
      <View style={styles.icon}>{icon}</View>
      <View style={styles.switchText}>
        {section ? <AppText variant="label">{section}</AppText> : null}
        <AppText style={styles.rowTitle}>{label}</AppText>
        <AppText style={styles.hint}>{hint}</AppText>
      </View>
      <View style={styles.switchBox}>
        <Switch
          value={value}
          onValueChange={onChange}
          disabled={disabled}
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
  hint: { fontFamily: playFonts.body, fontSize: 15, lineHeight: 20, color: colors.accent },
  rowTitle: { fontFamily: playFonts.heading, fontSize: 22, lineHeight: 28, color: colors.text },
  switchRow: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  disabled: { opacity: 0.5 },
  switchText: { flex: 1, gap: 2 },
  // The switch sits in its own box, centred against the text: on its own it rides at the top of the row.
  switchBox: { alignSelf: "stretch", justifyContent: "center" },
  icon: { width: ICON_SIZE, alignItems: "center", justifyContent: "center" },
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
