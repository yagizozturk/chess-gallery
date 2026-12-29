import type { TFunction } from "i18next";
import { useTranslation } from "react-i18next";
import { StyleSheet, View } from "react-native";

import type { BonusGame, BonusInfo } from "@/api/types";
import { AppText } from "@/components/app-text";
import { Card } from "@/components/card";
import { GameBadge } from "@/features/bonus/bonus-art";
import { RewardLines } from "@/features/bonus/reward-lines";
import { PuzzleButton } from "@/features/puzzle/puzzle-ui";
import { colors, playFonts, puzzleColors, spacing } from "@/theme";

const BADGE = 96;

/** What the game is about, under its title: who played a famous game and where, the opening's name. */
function aboutGame(game: BonusGame, t: TFunction): { name: string | null; place: string | null } {
  switch (game.type) {
    case "famous_game": {
      const { white, black, event, year } = game.details;
      return { name: t("bonus.versus", { white, black }), place: [event, year].filter((part) => part !== null).join(", ") || null };
    }
    case "opening":
      return { name: game.details.name, place: null };
    default:
      return { name: null, place: null };
  }
}

type BonusIntroProps = { info: BonusInfo; game: BonusGame; loading: boolean; failed: boolean; onStart: () => void };

/** The game the wheel stopped on, before it starts: what it is, the prize, Play (specs/036-bonus-games). */
export function BonusIntro({ info, game, loading, failed, onStart }: BonusIntroProps) {
  const { t } = useTranslation();
  const { name, place } = aboutGame(game, t);
  return (
    <View style={styles.root}>
      <GameBadge game={game.type} size={BADGE} />
      <View style={styles.texts}>
        <AppText variant="hero" style={styles.center} accessibilityRole="header">
          {t(`bonus.games.${game.type}.title`)}
        </AppText>
        {name ? <AppText style={styles.name}>{name}</AppText> : null}
        {place ? <AppText style={styles.muted}>{place}</AppText> : null}
        <AppText style={styles.center}>{t(`bonus.games.${game.type}.about`)}</AppText>
      </View>
      <Card style={styles.prize}>
        <Prize info={info} hints={game.type === "famous_game"} />
      </Card>
      {failed ? <AppText style={styles.error}>{t("bonus.loadError")}</AppText> : null}
      <View style={styles.button}>
        <PuzzleButton title={t("bonus.start")} onPress={onStart} loading={loading} />
      </View>
    </View>
  );
}

function Prize({ info, hints }: { info: BonusInfo; /** Hints take from the prize. */ hints: boolean }) {
  const { t } = useTranslation();
  const { won, reward } = info;
  const perfect = reward.perfect_coins ?? 0;
  if (won) {
    return <AppText style={styles.center}>{perfect > 0 ? t("bonus.perfectLeft", { count: perfect }) : t("bonus.alreadyWon")}</AppText>;
  }
  return (
    <>
      <AppText variant="label">{t("bonus.prize")}</AppText>
      <RewardLines reward={reward} />
      {perfect > 0 ? <AppText style={styles.muted}>{t("bonus.perfectPrize", { count: perfect })}</AppText> : null}
      {hints ? <AppText style={styles.muted}>{t("bonus.hintCost")}</AppText> : null}
    </>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, alignItems: "center", justifyContent: "center", gap: spacing.xl, padding: spacing.xl },
  texts: { alignItems: "center", gap: spacing.sm },
  center: { textAlign: "center" },
  name: { fontFamily: playFonts.bodyBold, fontSize: 19, lineHeight: 25, color: colors.yellow, textAlign: "center" },
  muted: { color: colors.textMuted, textAlign: "center" },
  prize: { alignItems: "center", alignSelf: "stretch" },
  error: { color: puzzleColors.wrong, textAlign: "center" },
  button: { alignSelf: "stretch" },
});
