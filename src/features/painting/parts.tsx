import Award from "lucide-react-native/icons/award";
import Dot from "lucide-react-native/icons/dot";
import Eye from "lucide-react-native/icons/eye";
import Paintbrush from "lucide-react-native/icons/paintbrush";
import ScrollText from "lucide-react-native/icons/scroll-text";
import X from "lucide-react-native/icons/x";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { StyleSheet, View, type ViewStyle } from "react-native";

import type { PaintingFact, PaintingFactKind } from "@/api/types";
import { AppText } from "@/components/app-text";
import { Chunky } from "@/components/chunky";
import { MuseumIcon } from "@/features/painting/art";
import { type CardContent, factColor } from "@/features/painting/facts";
import { FRAME_GOLD, FRAME_MAT } from "@/features/painting/layout";
import { colors, darkMapColors, paintingScreenColors, playFonts, radius, spacing } from "@/theme";

// The parts the painting screens share (specs/032-painting-screens): the gallery's painting and the map's viewer.

/** Text on these screens grows with the system's text size, up to this. Nothing is cut: lines wrap. */
export const MAX_FONT_SCALE = 1.4;
export const TOP_BUTTON = 48;
const BADGE = 40;

/** The round white close button at the top left (the map's viewer had it first). */
export function CloseButton({ onPress }: { onPress: () => void }) {
  const { t } = useTranslation();
  return (
    <Chunky
      color={darkMapColors.button}
      edgeColor={darkMapColors.buttonEdge}
      depth={4}
      radius={TOP_BUTTON / 2}
      onPress={onPress}
      hitSlop={8}
      accessibilityLabel={t("common.close")}
      faceStyle={styles.close}
    >
      <X size={24} strokeWidth={3.5} color={darkMapColors.buttonIcon} />
    </Chunky>
  );
}

/** A painting in its gold frame: a gold edge, a thin cream mat, a soft shadow. children: the painting at its own size. */
export function GoldFrame({ children, style }: { children: ReactNode; style?: ViewStyle }) {
  return (
    <View style={[styles.frame, style]}>
      <View style={styles.canvas}>{children}</View>
    </View>
  );
}

/** The museum and its city, after the gold temple. */
export function MuseumLine({ museum, color = colors.text }: { museum: string; color?: string }) {
  return (
    <View style={styles.museum}>
      <MuseumIcon size={24} />
      <AppText style={[styles.museumText, { color }]} maxFontSizeMultiplier={MAX_FONT_SCALE}>
        {museum}
      </AppText>
    </View>
  );
}

const KIND_ICONS: Record<PaintingFactKind, typeof Eye> = { look: Eye, story: ScrollText, technique: Paintbrush, matters: Award };

/**
 * The card under the painting (the gallery, the map's viewer): two or three facts as a list, each with an
 * icon for its kind (look, story, technique, its place in art history), a small label, a coloured heading
 * (green, yellow, lilac in turn) and a line or two. Thin rules between them. A painting without facts shows
 * its description as bullets; without either, no card (content null).
 */
export function FactCard({ content }: { content: CardContent }) {
  if (!content) return null;
  return (
    <View style={styles.card}>
      {content.kind === "facts"
        ? content.facts.map((fact, index) => <Fact key={index} fact={fact} index={index} />)
        : content.lines.map((line, index) => <Bullet key={index} text={line} index={index} />)}
    </View>
  );
}

function Fact({ fact, index }: { fact: PaintingFact; index: number }) {
  const { t } = useTranslation();
  const color = factColor(index);
  const Icon = fact.kind ? KIND_ICONS[fact.kind] : Dot;
  return (
    <>
      {index === 0 ? null : <View style={styles.rule} />}
      <View style={styles.item}>
        <Badge color={color}>
          <Icon size={22} strokeWidth={2.6} color={color} />
        </Badge>
        <View style={styles.itemText}>
          {fact.kind ? (
            <AppText style={styles.label} maxFontSizeMultiplier={MAX_FONT_SCALE}>
              {t(`painting.kinds.${fact.kind}`)}
            </AppText>
          ) : null}
          <AppText style={[styles.heading, { color }]} accessibilityRole="header" maxFontSizeMultiplier={MAX_FONT_SCALE}>
            {fact.heading}
          </AppText>
          <AppText style={styles.body} maxFontSizeMultiplier={MAX_FONT_SCALE}>
            {fact.body}
          </AppText>
        </View>
      </View>
    </>
  );
}

/** A line of the old description, as a bullet. */
function Bullet({ text, index }: { text: string; index: number }) {
  const color = factColor(index);
  return (
    <>
      {index === 0 ? null : <View style={styles.rule} />}
      <View style={styles.item}>
        <Badge color={color}>
          <Dot size={22} strokeWidth={6} color={color} />
        </Badge>
        <AppText style={[styles.body, styles.itemText]} maxFontSizeMultiplier={MAX_FONT_SCALE}>
          {text}
        </AppText>
      </View>
    </>
  );
}

/** The round tinted badge an icon sits in. */
function Badge({ color, children }: { color: string; children: ReactNode }) {
  return <View style={[styles.badge, { backgroundColor: `${color}26`, borderColor: `${color}66` }]}>{children}</View>;
}

const styles = StyleSheet.create({
  close: { width: TOP_BUTTON, height: TOP_BUTTON, alignItems: "center", justifyContent: "center" },
  frame: {
    alignSelf: "center",
    padding: FRAME_MAT,
    borderWidth: FRAME_GOLD,
    borderRadius: 9,
    borderColor: paintingScreenColors.frame,
    backgroundColor: paintingScreenColors.frameMat,
    shadowColor: paintingScreenColors.frameShadow,
    shadowOpacity: 0.4,
    shadowOffset: { width: 0, height: 6 },
    shadowRadius: 8,
    elevation: 6,
  },
  canvas: { borderRadius: 2, overflow: "hidden", backgroundColor: "#2A2320" },
  museum: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: spacing.sm, paddingHorizontal: spacing.lg },
  museumText: { flexShrink: 1, fontFamily: playFonts.bodyBold, fontSize: 17, lineHeight: 23, textAlign: "center" },
  card: {
    alignSelf: "stretch",
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.lg,
    borderRadius: radius.xl,
    borderWidth: 1.5,
    borderColor: colors.border,
    borderBottomWidth: 5,
    borderBottomColor: colors.cardEdge,
    backgroundColor: colors.surface,
  },
  item: { flexDirection: "row", alignItems: "flex-start", gap: spacing.md, paddingVertical: spacing.sm },
  itemText: { flex: 1, gap: 1 },
  badge: { width: BADGE, height: BADGE, borderRadius: BADGE / 2, borderWidth: 1.5, alignItems: "center", justifyContent: "center", marginTop: 2 },
  rule: { height: StyleSheet.hairlineWidth * 2, backgroundColor: colors.border, marginVertical: spacing.xs, marginLeft: BADGE + spacing.md },
  label: { fontFamily: playFonts.bodyBold, fontSize: 12, lineHeight: 16, letterSpacing: 0.8, textTransform: "uppercase", color: colors.textMuted },
  heading: { fontFamily: playFonts.heading, fontSize: 20, lineHeight: 25 },
  body: { fontFamily: playFonts.body, fontSize: 16, lineHeight: 22, color: colors.text },
});
