import { Image, type ImageSource } from "expo-image";
import { SymbolView } from "expo-symbols";
import { useTranslation } from "react-i18next";
import { StyleSheet, View } from "react-native";

import type { BonusInfo } from "@/api/types";
import { AppText } from "@/components/app-text";
import { Card } from "@/components/card";
import { GAME_ICONS } from "@/features/bonus/bonus-art";
import { WHEEL_GAMES } from "@/features/bonus/wheel";
import { PuzzleButton } from "@/features/puzzle/puzzle-ui";
import { bonusColors, colors, playFonts, puzzleColors, spacing } from "@/theme";

const BRUSH: ImageSource = require("../../../assets/icons/icon-art-pen.png");
const BADGE = 96;

type BonusIntroProps = { info: BonusInfo; game: NonNullable<BonusInfo["game"]>; loading: boolean; failed: boolean; onStart: () => void };

/** What the bonus is, before its clock starts: the game, the prize, Play (specs/034-bonus-games). */
export function BonusIntro({ info, game, loading, failed, onStart }: BonusIntroProps) {
  const { t } = useTranslation();
  const Icon = GAME_ICONS[game.type];
  const color = bonusColors.slices[WHEEL_GAMES.indexOf(game.type)] ?? bonusColors.slices[0];
  const { white_player: white, black_player: black } = game;
  const place = [game.event, game.year].filter((part) => part !== null).join(", ");
  return (
    <View style={styles.root}>
      <View style={[styles.badge, { backgroundColor: color }]}>
        <Icon size={BADGE * 0.52} strokeWidth={2.6} color="#FFFFFF" />
      </View>
      <View style={styles.texts}>
        <AppText variant="hero" style={styles.center} accessibilityRole="header">
          {game.title}
        </AppText>
        {white && black ? <AppText style={styles.players}>{t("bonus.versus", { white, black })}</AppText> : null}
        {place ? <AppText style={styles.place}>{place}</AppText> : null}
        <AppText style={styles.center}>{game.description}</AppText>
        {game.time_limit_seconds ? (
          <View style={styles.row}>
            <SymbolView name={{ ios: "timer", android: "timer" }} size={20} weight="bold" tintColor={puzzleColors.metaIcon} />
            <AppText style={styles.place}>{t("bonus.seconds", { count: game.time_limit_seconds })}</AppText>
          </View>
        ) : null}
      </View>
      <Card style={styles.prize}>
        {info.won ? (
          <AppText style={styles.center}>{t("bonus.alreadyWon")}</AppText>
        ) : (
          <>
            <AppText variant="label">{t("bonus.prize")}</AppText>
            <RewardLines coins={info.reward.coins} minutes={info.reward.boost_minutes} multiplier={info.reward.multiplier} />
            {(game.type === "famous_game" || game.type === "finish_like_master") && info.reward.hint_cost > 0 ? (
              <AppText style={styles.place}>{t("bonus.hintCost", { count: info.reward.hint_cost })}</AppText>
            ) : null}
          </>
        )}
      </Card>
      {failed ? <AppText style={styles.error}>{t("bonus.loadError")}</AppText> : null}
      <View style={styles.button}>
        <PuzzleButton title={t("bonus.start")} onPress={onStart} loading={loading} />
      </View>
    </View>
  );
}

/** "+25 brushes", and the x2 when there is one. */
export function RewardLines({ coins, minutes, multiplier }: { coins: number; minutes: number; multiplier: number }) {
  const { t } = useTranslation();
  return (
    <View style={styles.rewards}>
      <View style={styles.row}>
        <Image source={BRUSH} style={styles.brush} contentFit="contain" />
        <AppText style={styles.reward}>{t("common.coins", { count: coins })}</AppText>
      </View>
      {minutes > 0 ? (
        <View style={styles.row}>
          <SymbolView name={{ ios: "bolt.fill", android: "bolt" }} size={26} tintColor={bonusColors.metal} />
          <AppText style={styles.reward}>{t("bonus.boost", { n: multiplier, minutes })}</AppText>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, alignItems: "center", justifyContent: "center", gap: spacing.xl, padding: spacing.xl },
  badge: { width: BADGE, height: BADGE, borderRadius: BADGE / 2, alignItems: "center", justifyContent: "center" },
  texts: { alignItems: "center", gap: spacing.sm },
  center: { textAlign: "center" },
  players: { fontFamily: playFonts.bodyBold, fontSize: 19, lineHeight: 25, color: colors.yellow, textAlign: "center" },
  place: { color: colors.textMuted, textAlign: "center" },
  row: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  prize: { alignItems: "center", alignSelf: "stretch" },
  rewards: { gap: spacing.sm },
  brush: { width: 28, height: 28 },
  reward: { fontFamily: playFonts.bodyBold, fontSize: 19, lineHeight: 25, color: colors.text },
  error: { color: puzzleColors.wrong, textAlign: "center" },
  button: { alignSelf: "stretch" },
});
