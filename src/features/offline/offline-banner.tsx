import { SymbolView } from "expo-symbols";
import { useTranslation } from "react-i18next";
import { StyleSheet } from "react-native";
import Animated, { FadeIn, FadeOut } from "react-native-reanimated";

import { AppText } from "@/components/app-text";
import { useOnline } from "@/lib/network";
import { colors, playFonts, spacing } from "@/theme";

// The thin offline strip under the top bar (specs/030-offline-play): play goes on, the progress is kept
// for the sync. Only while offline.

const MAX_FONT_SCALE = 1.3;
const OFFLINE_BANNER_HEIGHT = 26;

export function OfflineBanner() {
  const { t } = useTranslation();
  const online = useOnline();
  if (online) return null;
  return (
    <Animated.View entering={FadeIn.duration(200)} exiting={FadeOut.duration(200)} style={styles.banner} accessibilityLiveRegion="polite">
      <SymbolView name={{ ios: "wifi.slash", android: "wifi_off" }} size={14} tintColor={colors.textMuted} />
      <AppText style={styles.text} numberOfLines={1} maxFontSizeMultiplier={MAX_FONT_SCALE}>
        {t("offline.banner")}
      </AppText>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  banner: {
    height: OFFLINE_BANNER_HEIGHT,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.xs,
    marginHorizontal: spacing.lg,
    paddingHorizontal: spacing.md,
    borderRadius: OFFLINE_BANNER_HEIGHT / 2,
    backgroundColor: colors.surface,
  },
  text: {
    flexShrink: 1,
    fontFamily: playFonts.bodyBold,
    fontSize: 13,
    lineHeight: 17,
    color: colors.textMuted,
  },
});
