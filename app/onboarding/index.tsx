import { Image } from "expo-image";
import { router } from "expo-router";
import { ArrowRight } from "lucide-react-native";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { useToast } from "@/components/toast";
import { useAnyProvider } from "@/features/auth/account-buttons";
import { AccountSheet } from "@/features/auth/account-sheet";
import { StillBackdrop } from "@/features/map/map-backdrop";
import { PlayButton } from "@/features/onboarding/ui/play-button";
import { PlayText } from "@/features/onboarding/ui/play-text";
import { withButtonSound } from "@/features/sound/button-sound";
import { splashIsUp } from "@/features/splash/app-splash";
import { Lisa } from "@/features/splash/lisa";
import { playColors, playFonts } from "@/theme";

const LOGO = require("../../assets/splash/logo.png");

/**
 * The first screen: the logo, Lisa playing a knight out of her frame, one line, Start. Nothing scrolls.
 * After a cold start she has just played her knight on the splash over this screen; she plays it here
 * when the screen opens later (after a sign-out).
 * Under Start, "I already have an account" brings back a saved player (specs/027).
 */
export default function WelcomeScreen() {
  const { t } = useTranslation();
  const toast = useToast();
  const anyProvider = useAnyProvider();
  const [signIn, setSignIn] = useState(false);
  const [lisaMoves] = useState(() => !splashIsUp());

  // The account was found: AuthProvider now has its session and the root guard opens the map.
  const onSwitched = () => setSignIn(false);
  // No account with that identity: this new guest was saved under it instead. On to the level question.
  const onLinked = () => {
    setSignIn(false);
    toast.show({ title: t("account.newJourneyTitle"), message: t("account.newJourneyBody"), tone: "info" });
    router.push("/onboarding/level");
  };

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
        <Lisa style={styles.lisa} moves={lisaMoves} />
        <PlayText style={styles.tagline}>{t("onboarding.welcome.tagline")}</PlayText>
      </View>
      <View style={styles.footer}>
        <PlayButton
          title={t("onboarding.welcome.start")}
          icon={<ArrowRight size={26} strokeWidth={3.5} color={playColors.onButton} />}
          onPress={() => router.push("/onboarding/level")}
        />
        {anyProvider ? (
          <Pressable
            onPress={withButtonSound(() => setSignIn(true))}
            accessibilityRole="button"
            hitSlop={8}
            style={({ pressed }) => [styles.haveAccount, pressed && styles.pressed]}
          >
            <PlayText style={styles.haveAccountText}>{t("account.haveAccount")}</PlayText>
          </Pressable>
        ) : null}
      </View>
      <AccountSheet
        visible={signIn}
        title={t("account.signInTitle")}
        message={t("account.signInBody")}
        dismissLabel={t("common.cancel")}
        onClose={() => setSignIn(false)}
        onLinked={onLinked}
        onSwitched={onSwitched}
      />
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
  footer: { paddingHorizontal: 22, paddingBottom: 14, paddingTop: 10, gap: 6 },
  haveAccount: { alignSelf: "center", minHeight: 44, justifyContent: "center", paddingHorizontal: 12 },
  haveAccountText: { fontFamily: playFonts.bodyBold, fontSize: 18, lineHeight: 24, color: playColors.cream, textDecorationLine: "underline" },
  pressed: { opacity: 0.6 },
});
