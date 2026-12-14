import { Image } from "expo-image";
import { router } from "expo-router";
import { ArrowRight } from "lucide-react-native";
import { useTranslation } from "react-i18next";
import { StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { StillBackdrop } from "@/features/map/map-backdrop";
import { PlayButton } from "@/features/onboarding/ui/play-button";
import { PlayText } from "@/features/onboarding/ui/play-text";
import { colors, playColors, playFonts } from "@/theme";

const LOGO = require("../../assets/splash/logo.png");
const LISA = require("../../assets/splash/lisa.png");

/** The first screen: the logo, Lisa playing a knight out of her frame, one line, Start. Nothing scrolls. */
export default function WelcomeScreen() {
  const { t } = useTranslation();
  return (
    <SafeAreaView style={styles.root} edges={["top", "bottom"]}>
      <StillBackdrop />
      <View style={styles.content}>
        <Image
          source={LOGO}
          style={styles.logo}
          contentFit="contain"
          accessibilityRole="header"
          accessibilityLabel={t("onboarding.welcome.title")}
        />
        <Image source={LISA} style={styles.lisa} contentFit="contain" accessible={false} />
        <PlayText style={styles.tagline}>{t("onboarding.welcome.tagline")}</PlayText>
      </View>
      <View style={styles.footer}>
        <PlayButton
          title={t("onboarding.welcome.start")}
          icon={<ArrowRight size={26} strokeWidth={3.5} color={colors.onYellow} />}
          onPress={() => router.push("/onboarding/level")}
        />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: playColors.wall },
  content: { flex: 1, alignItems: "center", justifyContent: "center", paddingHorizontal: 22, paddingTop: 12, gap: 8 },
  // Both pictures keep their ratio and shrink on short screens instead of scrolling.
  logo: { width: "86%", maxHeight: 190, aspectRatio: 750 / 375, flexShrink: 1 },
  lisa: { width: "100%", aspectRatio: 750 / 805, flexShrink: 1 },
  tagline: {
    fontFamily: playFonts.bodyBold,
    fontSize: 24,
    lineHeight: 30,
    color: playColors.cream,
    textAlign: "center",
    marginTop: 4,
  },
  footer: { paddingHorizontal: 22, paddingBottom: 14, paddingTop: 10 },
});
