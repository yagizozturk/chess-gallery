import type { PieceSymbol } from "chess.js";
import { SymbolView } from "expo-symbols";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, StyleSheet, View } from "react-native";

import { AppText } from "@/components/app-text";
import { Card } from "@/components/card";
import { Screen } from "@/components/screen";
import { ScreenHeader } from "@/components/screen-header";
import { PieceArt } from "@/features/puzzle/board/piece-art";
import { pieceSets, type PieceSet } from "@/features/puzzle/board/piece-sets";
import { useBoardTheme } from "@/features/settings/board-theme-setting";
import { setPieceSet, usePieceSet } from "@/features/settings/piece-set-setting";
import { withButtonSound } from "@/features/sound/button-sound";
import { colors, playFonts, radius, spacing } from "@/theme";

/** The six pieces, one row of each colour, in the preview. */
const PREVIEW: PieceSymbol[] = ["k", "q", "r", "b", "n", "p"];

/** Settings → Board → Pieces (specs/028-piece-sets): each set on the picked board colour; a tap picks it at once. */
export default function PiecesScreen() {
  const { t } = useTranslation();
  const picked = usePieceSet();
  return (
    <Screen scroll header={<ScreenHeader title={t("settings.piecesTitle")} />}>
      <AppText variant="caption">{t("settings.piecesHint")}</AppText>
      {pieceSets.map((set) => (
        <PieceSetCard key={set.id} set={set} selected={set.id === picked.id} />
      ))}
    </Screen>
  );
}

function PieceSetCard({ set, selected }: { set: PieceSet; selected: boolean }) {
  const { t } = useTranslation();
  const name = t(`settings.pieceSets.${set.id}`);
  return (
    <Card style={selected ? [styles.card, styles.cardSelected] : styles.card}>
      <Pressable
        testID={`piece-set-${set.id}`}
        style={({ pressed }) => [styles.press, pressed && styles.pressed]}
        onPress={withButtonSound(() => setPieceSet(set.id))}
        accessibilityRole="radio"
        accessibilityState={{ checked: selected }}
        accessibilityLabel={name}
      >
        <View style={styles.titleRow}>
          <AppText style={styles.name}>{name}</AppText>
          {selected ? (
            <SymbolView name={{ ios: "checkmark.circle.fill", android: "check_circle" }} size={26} tintColor={colors.yellow} />
          ) : null}
        </View>
        <PiecePreview set={set} />
      </Pressable>
    </Card>
  );
}

/** Two rows of six squares in the board's colours and frame: the black pieces over the white ones. */
function PiecePreview({ set }: { set: PieceSet }) {
  const theme = useBoardTheme();
  const [square, setSquare] = useState(0);
  return (
    <View style={[styles.board, { borderColor: theme.frame }]}>
      <View onLayout={(event) => setSquare(event.nativeEvent.layout.width / PREVIEW.length)}>
        {(["b", "w"] as const).map((color, row) => (
          <View key={color} style={styles.row}>
            {PREVIEW.map((type, column) => (
              <View
                key={type}
                style={[styles.square, { backgroundColor: (row + column) % 2 === 0 ? theme.light : theme.dark }]}
              >
                {square > 0 ? <PieceArt type={type} color={color} size={square} images={set.images} /> : null}
              </View>
            ))}
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  // The press fills the card's face; the border is always 3 wide, so picking a set doesn't move it.
  card: { padding: 0, overflow: "hidden", borderWidth: 3 },
  cardSelected: { borderColor: colors.yellow },
  press: { gap: spacing.md, padding: spacing.lg },
  pressed: { backgroundColor: colors.surfacePressed },
  titleRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", minHeight: 28 },
  name: { fontFamily: playFonts.heading, fontSize: 22, lineHeight: 28, color: colors.text },
  board: { borderRadius: radius.sm, borderWidth: 4, overflow: "hidden" },
  row: { flexDirection: "row" },
  square: { flex: 1, aspectRatio: 1 },
});
