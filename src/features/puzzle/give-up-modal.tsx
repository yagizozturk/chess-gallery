import { useTranslation } from "react-i18next";
import { Modal, Pressable, StyleSheet, View } from "react-native";
import Animated from "react-native-reanimated";

import { AppText } from "@/components/app-text";
import { Button } from "@/components/button";
import { Card, MODAL_EDGE } from "@/components/card";
import { popupEntering } from "@/components/popup-motion";
import { colors, spacing } from "@/theme";

type GiveUpModalProps = {
  visible: boolean;
  /** The brushes giving up takes (about: worked out offline); null when it takes none. */
  loss: { amount: number; about: boolean } | null;
  onKeepPlaying: () => void;
  onGiveUp: () => void;
};

/** "Give up this puzzle?", on the guess's card. A tap beside it or Android back keeps playing. */
export function GiveUpModal({ visible, loss, onKeepPlaying, onGiveUp }: GiveUpModalProps) {
  const { t } = useTranslation();
  return (
    <Modal visible={visible} transparent statusBarTranslucent animationType="fade" onRequestClose={onKeepPlaying}>
      <View style={styles.backdrop}>
        {/* Not told to a screen reader: the button says the same. */}
        <Pressable testID="give-up-backdrop" style={StyleSheet.absoluteFill} onPress={onKeepPlaying} accessible={false} />
        <Animated.View entering={popupEntering} style={styles.place}>
          <Card style={styles.card} edge={MODAL_EDGE}>
            <AppText variant="title" style={styles.centerText} accessibilityRole="header">
              {t("puzzle.abandonTitle")}
            </AppText>
            {loss ? (
              <AppText variant="button" style={styles.loss}>
                {t(loss.about ? "puzzle.abandonCostAbout" : "puzzle.abandonCost", { count: loss.amount })}
              </AppText>
            ) : null}
            <AppText variant="caption" style={styles.centerText}>
              {t("puzzle.abandonBody")}
            </AppText>
            <View style={styles.buttons}>
              <Button title={t("puzzle.keepPlaying")} onPress={onKeepPlaying} />
              <Button title={t("puzzle.abandonConfirm")} variant="ghost" onPress={onGiveUp} />
            </View>
          </Card>
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: "center", padding: spacing.xl, backgroundColor: colors.backdrop },
  place: { width: "100%", maxWidth: 420, alignSelf: "center" },
  // As the guess's card (guess-modal.tsx).
  card: {
    gap: spacing.md,
    backgroundColor: colors.surface,
    borderRadius: 26,
    borderWidth: 1.5,
    borderColor: colors.border,
    padding: spacing.xl,
  },
  centerText: { textAlign: "center" },
  loss: { color: colors.danger, textAlign: "center" },
  buttons: { gap: spacing.xs, marginTop: spacing.xs },
});
