import { Image, type ImageSource } from "expo-image";
import { useTranslation } from "react-i18next";
import { Modal, Pressable, StyleSheet, useWindowDimensions, View } from "react-native";
import Animated, { ZoomIn } from "react-native-reanimated";

import { AppText } from "@/components/app-text";
import { Button } from "@/components/button";
import { Card, MODAL_EDGE } from "@/components/card";
import { AccountButtons } from "@/features/auth/account-buttons";
import type { AccountProvider } from "@/features/auth/credentials";
import { colors, playFonts, radius, spacing } from "@/theme";

// The knight on a violet slab with a gold shield, as on the Settings account card.
const KNIGHT: ImageSource = require("../../../assets/settings/settings-knight.png");
const MAX_CARD = 420;

type AccountSheetProps = {
  visible: boolean;
  title: string;
  message: string;
  /** The text button under the providers ("Not now", "Cancel"). */
  dismissLabel: string;
  onClose: () => void;
  onLinked?: (provider: AccountProvider) => void;
  onSwitched?: (provider: AccountProvider) => void;
  /** iOS: after the fade-out, when another modal may open. */
  onDismissed?: () => void;
};

/** A popup with the knight, a line or two and Continue with Apple / Google (specs/027). */
export function AccountSheet({ visible, title, message, dismissLabel, onClose, onLinked, onSwitched, onDismissed }: AccountSheetProps) {
  const { t } = useTranslation();
  const { width } = useWindowDimensions();
  const cardWidth = Math.min(width - 2 * spacing.xl, MAX_CARD);

  return (
    <Modal visible={visible} transparent animationType="fade" statusBarTranslucent onRequestClose={onClose} onDismiss={onDismissed}>
      <View style={styles.backdrop}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel={t("common.close")} />
        <Animated.View entering={ZoomIn.springify().damping(16)} style={{ width: cardWidth }}>
          <Card style={styles.card} edge={MODAL_EDGE}>
            <Image source={KNIGHT} style={styles.picture} contentFit="contain" accessible={false} />
            <View style={styles.text}>
              <AppText style={styles.title} accessibilityRole="header" maxFontSizeMultiplier={1.2}>
                {title}
              </AppText>
              <AppText style={styles.message} maxFontSizeMultiplier={1.3}>
                {message}
              </AppText>
            </View>
            <AccountButtons onLinked={onLinked} onSwitched={onSwitched} />
            <Button variant="ghost" title={dismissLabel} onPress={onClose} />
          </Card>
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: colors.backdrop },
  card: {
    alignItems: "stretch",
    gap: spacing.lg,
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.lg,
    paddingBottom: spacing.md,
    borderRadius: radius.xl + 8,
    borderWidth: 2,
    borderColor: colors.violetEdge,
    backgroundColor: colors.surface,
  },
  picture: { alignSelf: "center", width: 200, aspectRatio: 500 / 333 },
  text: { alignItems: "center", gap: spacing.sm },
  title: { fontFamily: playFonts.heading, fontSize: 30, lineHeight: 36, color: colors.text, textAlign: "center" },
  message: { fontFamily: playFonts.body, fontSize: 17, lineHeight: 23, color: colors.accent, textAlign: "center" },
});
