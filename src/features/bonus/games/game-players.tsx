import { useTranslation } from "react-i18next";
import { StyleSheet, View } from "react-native";

import type { FamousGameDetails } from "@/api/types";
import { AppText } from "@/components/app-text";
import { bonusColors, colors, playFonts, spacing } from "@/theme";

const DISC = 16;

/** Who played the famous game: White and Black, the side the player takes over marked (specs/036-bonus-games). */
export function GamePlayers({ game, side }: { game: FamousGameDetails; side: "w" | "b" }) {
  const { t } = useTranslation();
  const players = [
    { color: "w", name: game.white },
    { color: "b", name: game.black },
  ] as const;
  return (
    <View style={styles.root}>
      {players.map(({ color, name }) => {
        const own = color === side;
        return (
          <View key={color} style={styles.row} accessible accessibilityLabel={`${t(`bonus.sides.${color}`)}: ${name}${own ? `, ${t("bonus.you")}` : ""}`}>
            <View style={[styles.disc, color === "w" ? styles.white : styles.black]} />
            <AppText numberOfLines={1} style={[styles.name, own && styles.own]}>
              {name}
            </AppText>
            {own ? <AppText style={styles.you}>{t("bonus.you")}</AppText> : null}
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, gap: 2 },
  row: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  disc: { width: DISC, height: DISC, borderRadius: DISC / 2, borderWidth: 2 },
  white: { backgroundColor: bonusColors.whiteSide, borderColor: bonusColors.whiteSide },
  black: { backgroundColor: bonusColors.blackSide, borderColor: colors.textMuted },
  name: { flexShrink: 1, fontFamily: playFonts.bodyBold, fontSize: 17, lineHeight: 22, color: colors.textMuted },
  own: { color: colors.yellow },
  you: { fontSize: 13, lineHeight: 18, color: colors.textMuted },
});
