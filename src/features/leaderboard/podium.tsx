import { Image, type ImageSource } from "expo-image";
import { useTranslation } from "react-i18next";
import { StyleSheet, View } from "react-native";

import type { LeaderboardEntry } from "@/api/types";
import { AppText } from "@/components/app-text";
import { HeadingGlyphs } from "@/components/heading-glyphs";
import { formatCoins } from "@/features/leaderboard/format";
import { colors, playFonts } from "@/theme";

const STAGE: ImageSource = require("../../../assets/leaderboard/leader-stage.png");
const BRUSH: ImageSource = require("../../../assets/icons/icon-art-pen.png");
/** The stage image's size in pixels; FACES are measured on it. */
const STAGE_WIDTH = 750;
const STAGE_HEIGHT = 469;
/** The purple front of each step, where the name and the score go: 1st (middle), 2nd (left), 3rd (right). */
const FACES = [
  { left: 269, top: 293, width: 210, height: 105, strip: { left: 252, width: 245 } },
  { left: 75, top: 326, width: 183, height: 79, strip: { left: 55, width: 193 } },
  { left: 491, top: 331, width: 182, height: 74, strip: { left: 500, width: 194 } },
] as const;
/** The cream strip along the bottom of the three steps, where the titles go. */
const STRIP = { top: 405, height: 32 };
// The faces are a fixed size, so their text may only grow so much.
const MAX_FONT_SCALE = 1.1;

/**
 * The top three on the stage (assets/leaderboard/leader-stage.png): the portraits, crown and rank badges
 * are part of the image; the names and coin counts are laid on its three purple fronts.
 */
export function Podium({ entries, titleOf, width }: { entries: LeaderboardEntry[]; /** "Sketcher"; null from an older server. */ titleOf: (entry: LeaderboardEntry) => string | null; width: number }) {
  const scale = width / STAGE_WIDTH;
  return (
    <View style={{ width, height: STAGE_HEIGHT * scale }}>
      <Image source={STAGE} style={StyleSheet.absoluteFill} contentFit="contain" />
      {FACES.map((face, index) => (
        <Place key={index} entry={entries[index]} titleOf={titleOf} scale={scale} face={face} />
      ))}
    </View>
  );
}

type PlaceProps = { entry: LeaderboardEntry | undefined; titleOf: (entry: LeaderboardEntry) => string | null; scale: number; face: (typeof FACES)[number] };

function Place({ entry, titleOf, scale, face }: PlaceProps) {
  const { t, i18n } = useTranslation();
  const box = { left: face.left * scale, top: face.top * scale, width: face.width * scale, height: face.height * scale };
  if (!entry) return <View style={[styles.face, box]} />;

  const name = entry.display_name ?? t("leaderboard.unnamed");
  const coins = formatCoins(entry.coins, i18n.language);
  const title = titleOf(entry);
  const strip = { left: face.strip.left * scale, top: STRIP.top * scale, width: face.strip.width * scale, height: STRIP.height * scale };
  return (
    <>
      <View
        style={[styles.face, box, { paddingHorizontal: 10 * scale }]}
        accessible
        accessibilityLabel={t("leaderboard.rowLabel", { rank: entry.rank, name: title ? t("leaderboard.rowTitle", { name, title }) : name, coins })}
      >
        <AppText
          style={[styles.name, { fontSize: 34 * scale, lineHeight: 40 * scale }, entry.is_me && styles.me]}
          numberOfLines={1}
          adjustsFontSizeToFit
          maxFontSizeMultiplier={MAX_FONT_SCALE}
        >
          {name}
        </AppText>
        <View style={styles.score}>
          <Image source={BRUSH} style={{ width: 46 * scale, height: 46 * scale }} contentFit="contain" />
          <AppText style={[styles.coins, { fontSize: 30 * scale, lineHeight: 36 * scale }]} maxFontSizeMultiplier={MAX_FONT_SCALE}>
            {coins}
          </AppText>
        </View>
      </View>
      {title ? (
        <View style={[styles.face, strip]} accessible={false} importantForAccessibility="no-hide-descendants">
          <AppText
            style={[styles.title, { fontSize: 24 * scale, lineHeight: 30 * scale }]}
            numberOfLines={1}
            adjustsFontSizeToFit
            maxFontSizeMultiplier={MAX_FONT_SCALE}
          >
            <HeadingGlyphs>{title}</HeadingGlyphs>
          </AppText>
        </View>
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  face: { position: "absolute", alignItems: "center", justifyContent: "center" },
  name: { fontFamily: playFonts.heading, color: colors.text, textAlign: "center" },
  title: { fontFamily: playFonts.heading, color: colors.onYellow, textAlign: "center" },
  me: { color: colors.gold },
  score: { flexDirection: "row", alignItems: "center", gap: 2 },
  coins: { fontFamily: playFonts.heading, color: colors.text, fontVariant: ["tabular-nums"] },
});
