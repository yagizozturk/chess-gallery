import { Image, type ImageSource } from "expo-image";
import { useTranslation } from "react-i18next";
import { StyleSheet, View } from "react-native";

import type { LeaderboardEntry } from "@/api/types";
import { AppText } from "@/components/app-text";
import { AVATAR_DISC, avatarFor } from "@/features/leaderboard/avatars";
import { formatCoins } from "@/features/leaderboard/format";
import { colors, playFonts, spacing } from "@/theme";

const BRUSH: ImageSource = require("../../../assets/icons/icon-art-pen.png");
const AVATAR = 42;
const ME_AVATAR = 46;
const RING = 3;
const MAX_FONT_SCALE = 1.3;

/**
 * One player under the podium: rank, avatar piece, name over their title, coins. variant "me" is the player's own row
 * pinned above the tab bar: "You" on a raised violet bar.
 */
export function LeaderboardRow({ entry, title, variant = "list" }: { entry: LeaderboardEntry; /** "Apprentice II"; null from an older server. */ title: string | null; variant?: "list" | "me" }) {
  const { t, i18n } = useTranslation();
  const me = variant === "me";
  const name = me ? t("leaderboard.you") : (entry.display_name ?? t("leaderboard.unnamed"));
  const coins = formatCoins(entry.coins, i18n.language);
  const spoken = title ? t("leaderboard.rowTitle", { name, title }) : name;
  const avatar = me ? ME_AVATAR : AVATAR;
  // Inside the ring on the player's own row.
  const image = (me ? avatar - 2 * RING : avatar) / AVATAR_DISC;

  return (
    <View
      style={[styles.row, me && styles.meRow]}
      accessible
      accessibilityLabel={
        entry.rank === null
          ? `${spoken}, ${t("leaderboard.unranked")}, ${coins}`
          : t("leaderboard.rowLabel", { rank: entry.rank, name: spoken, coins })
      }
    >
      <AppText style={[styles.rank, me && styles.meRank]} numberOfLines={1} adjustsFontSizeToFit maxFontSizeMultiplier={MAX_FONT_SCALE}>
        {entry.rank ?? "–"}
      </AppText>
      <View style={[styles.avatar, { width: avatar, height: avatar, borderRadius: avatar / 2 }, me && styles.meAvatar]}>
        <Image source={avatarFor(entry.start_level)} style={{ width: image, height: image }} contentFit="contain" />
      </View>
      <View style={styles.who}>
        <AppText
          style={[styles.name, me && styles.meName, !me && entry.is_me && styles.highlight]}
          numberOfLines={1}
          maxFontSizeMultiplier={MAX_FONT_SCALE}
        >
          {name}
        </AppText>
        {title ? (
          <AppText style={[styles.title, me && styles.meTitle]} numberOfLines={1} maxFontSizeMultiplier={MAX_FONT_SCALE}>
            {title}
          </AppText>
        ) : null}
      </View>
      <Image source={BRUSH} style={styles.brush} contentFit="contain" />
      <AppText style={[styles.coins, me && styles.meCoins]} numberOfLines={1} maxFontSizeMultiplier={MAX_FONT_SCALE}>
        {coins}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: spacing.md, minHeight: 62, paddingHorizontal: spacing.lg },
  meRow: {
    minHeight: 72,
    borderRadius: 24,
    backgroundColor: colors.violet,
    borderBottomWidth: 5,
    borderBottomColor: colors.violetEdge,
  },
  rank: { width: 34, fontFamily: playFonts.heading, fontSize: 22, color: colors.text, textAlign: "center", fontVariant: ["tabular-nums"] },
  meRank: { width: 40, fontSize: 26 },
  // The image's transparent margin spills past the box; only its disc fills it.
  avatar: { alignItems: "center", justifyContent: "center" },
  meAvatar: { borderWidth: RING, borderColor: colors.accent },
  who: { flex: 1 },
  title: { fontFamily: playFonts.bodyBold, fontSize: 14, lineHeight: 18, color: colors.accent },
  meTitle: { color: colors.text },
  name: { fontFamily: playFonts.heading, fontSize: 20, color: colors.text },
  meName: { fontSize: 23 },
  highlight: { color: colors.gold },
  brush: { width: 30, height: 30 },
  coins: { fontFamily: playFonts.heading, fontSize: 20, color: colors.text, fontVariant: ["tabular-nums"] },
  meCoins: { fontSize: 23 },
});
