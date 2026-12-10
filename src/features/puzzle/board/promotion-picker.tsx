import type { Color } from "chess.js";
import { useTranslation } from "react-i18next";
import { Modal, Pressable, StyleSheet, View } from "react-native";

import { AppText } from "@/components/app-text";
import { PROMOTION_PIECES, type PromotionPiece } from "@/features/puzzle/board/board-rules";
import { PieceArt } from "@/features/puzzle/board/piece-art";
import { boardColors, colors, fonts, radius, spacing } from "@/theme";

type PromotionPickerProps = {
  /** Colour of the pawn being promoted; null keeps the picker closed. */
  color: Color | null;
  onPick: (piece: PromotionPiece) => void;
  /** Closed without a choice: the move is taken back. */
  onCancel: () => void;
};

export function PromotionPicker({ color, onPick, onCancel }: PromotionPickerProps) {
  const { t } = useTranslation();
  if (!color) return null;
  return (
    <Modal visible transparent animationType="fade" onRequestClose={onCancel}>
      <View style={styles.backdrop}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onCancel} accessibilityLabel={t("common.cancel")} />
        <View style={styles.card}>
          <AppText style={styles.title}>{t("puzzle.promotion.title")}</AppText>
          <View style={styles.pieces}>
            {PROMOTION_PIECES.map((piece) => (
              <Pressable
                key={piece}
                testID={`promote-${piece}`}
                style={({ pressed }) => [styles.piece, pressed && styles.pressed]}
                onPress={() => onPick(piece)}
                accessibilityRole="button"
                accessibilityLabel={t(`puzzle.promotion.${piece}`)}
              >
                <PieceArt type={piece} color={color} size={52} />
              </Pressable>
            ))}
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: "rgba(20, 33, 61, 0.45)" },
  card: {
    alignItems: "center",
    gap: spacing.md,
    padding: spacing.lg,
    borderRadius: radius.lg,
    borderWidth: 2,
    borderColor: colors.gold,
    backgroundColor: colors.surface,
  },
  title: { fontFamily: fonts.displayBold, fontSize: 22, color: colors.navy },
  pieces: { flexDirection: "row", gap: spacing.sm },
  piece: { padding: spacing.xs, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, backgroundColor: boardColors.light },
  pressed: { backgroundColor: colors.goldLight },
});
