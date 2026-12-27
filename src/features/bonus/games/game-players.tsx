import { useTranslation } from "react-i18next";
import { StyleSheet, View } from "react-native";

import type { BonusInfo } from "@/api/types";
import { AppText } from "@/components/app-text";
import { bonusColors, colors, playFonts, spacing } from "@/theme";

type GamePlayersProps = { game: NonNullable<BonusInfo["game"]>; /** The colour the player plays. */ side: "w" | "b" };

/** Who played the famous game (specs/034-bonus-games): White and Black, the side the player takes over marked. */
export function GamePlayers({ game, side }: GamePlayersProps) {
  const { t } = useTranslation();
  const players = [
    { color: "w" as const, name: game.white_player },
    { color: "b" as const, name: game.black_player },
  ];
  return (
    <View style={styles.root}>
      {players.map(({ color, name }) =>
        name ? (
          <View key={color} style={styles.row} accessible accessibilityLabel={`${t(`bonus.sides.${color}`)}: ${name}`}>
            <View style={[styles.disc, color === "w" ? styles.white : styles.black]} />
            <AppText numberOfLines={1} style={[styles.name, color === side && styles.own]}>
              {name}
            </AppText>
            {color === side ? <AppText style={styles.you}>{t("bonus.you")}</AppText> : null}
          </View>
        ) : null,
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: 2 },
  row: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  disc: { width: 16, height: 16, borderRadius: 8, borderWidth: 2 },
  white: { backgroundColor: "#FFFFFF", borderColor: "#FFFFFF" },
  black: { backgroundColor: bonusColors.bomb, borderColor: colors.textMuted },
  name: { flexShrink: 1, fontFamily: playFonts.bodyBold, fontSize: 17, lineHeight: 22, color: colors.textMuted },
  own: { color: colors.yellow },
  you: { fontSize: 13, lineHeight: 18, color: colors.textMuted },
});
