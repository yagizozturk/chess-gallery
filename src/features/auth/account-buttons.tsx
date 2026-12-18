import * as AppleAuthentication from "expo-apple-authentication";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from "react-native";
import Svg, { Path } from "react-native-svg";

import { type AccountProvider, isAppleAvailable, isGoogleAvailable } from "@/features/auth/credentials";
import { useConnectAccount } from "@/features/auth/use-connect-account";
import { withButtonSound } from "@/features/sound/button-sound";
import { radius, spacing } from "@/theme";

const BUTTON_HEIGHT = 52;
const BUTTON_RADIUS = radius.lg;

// Apple's answer, kept once known: a popup opened later draws its Apple button on the first frame,
// instead of growing (and jumping, centred) when the answer comes in.
let appleKnown: boolean | null = null;

/** Whether Sign in with Apple can be offered here (iOS 13+ with an Apple ID). */
export function useAppleAvailable(): boolean {
  const [available, setAvailable] = useState(appleKnown ?? false);
  useEffect(() => {
    if (appleKnown !== null) return;
    let live = true;
    void isAppleAvailable().then((value) => {
      appleKnown = value;
      if (live) setAvailable(value);
    });
    return () => {
      live = false;
    };
  }, []);
  return available;
}

/** Whether this device offers any way to sign in (Apple and/or Google). */
export function useAnyProvider(): boolean {
  return useAppleAvailable() || isGoogleAvailable();
}

type AccountButtonsProps = {
  /** Providers already linked: no button for them. */
  exclude?: readonly AccountProvider[];
  onLinked?: (provider: AccountProvider) => void;
  onSwitched?: (provider: AccountProvider) => void;
};

/**
 * "Continue with Apple" and "Continue with Google", one under the other (specs/027). Apple's own
 * button (its look is Apple's rule); Google's in its branding: white, the four-colour G.
 */
export function AccountButtons({ exclude = [], onLinked, onSwitched }: AccountButtonsProps) {
  const { connect, busy } = useConnectAccount({ onLinked, onSwitched });
  const apple = useAppleAvailable() && !exclude.includes("apple");
  const google = isGoogleAvailable() && !exclude.includes("google");
  if (!apple && !google) return null;

  return (
    <View style={styles.buttons}>
      {apple ? (
        <View pointerEvents={busy ? "none" : "auto"}>
          <AppleAuthentication.AppleAuthenticationButton
            buttonType={AppleAuthentication.AppleAuthenticationButtonType.CONTINUE}
            buttonStyle={AppleAuthentication.AppleAuthenticationButtonStyle.WHITE}
            cornerRadius={BUTTON_RADIUS}
            style={styles.apple}
            onPress={withButtonSound(() => void connect("apple"))}
          />
          {busy === "apple" ? <Busy /> : null}
        </View>
      ) : null}
      {google ? <GoogleButton busy={busy === "google"} disabled={busy !== null} onPress={() => void connect("google")} /> : null}
    </View>
  );
}

function GoogleButton({ busy, disabled, onPress }: { busy: boolean; disabled: boolean; onPress: () => void }) {
  const { t } = useTranslation();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled, busy }}
      disabled={disabled}
      onPress={withButtonSound(onPress)}
      style={({ pressed }) => [styles.google, pressed && styles.pressed]}
    >
      <GoogleLogo />
      <Text style={styles.googleText} numberOfLines={1} maxFontSizeMultiplier={1.3}>
        {t("account.continueWithGoogle")}
      </Text>
      {busy ? <Busy /> : null}
    </Pressable>
  );
}

function Busy() {
  return (
    <View style={styles.busy}>
      <ActivityIndicator color="#1F1F1F" />
    </View>
  );
}

/** Google's "G" mark, as Google gives it for sign-in buttons. */
function GoogleLogo() {
  return (
    <Svg width={20} height={20} viewBox="0 0 48 48" accessible={false}>
      <Path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <Path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
      <Path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
      <Path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    </Svg>
  );
}

const styles = StyleSheet.create({
  buttons: { gap: spacing.md },
  apple: { height: BUTTON_HEIGHT, width: "100%" },
  google: {
    height: BUTTON_HEIGHT,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    borderRadius: BUTTON_RADIUS,
    backgroundColor: "#FFFFFF",
  },
  pressed: { opacity: 0.85 },
  // System font like Apple's button beside it, so the two read as a pair.
  googleText: { fontSize: 19, fontWeight: "500", color: "#1F1F1F", letterSpacing: -0.2 },
  busy: {
    ...StyleSheet.absoluteFill,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: BUTTON_RADIUS,
    backgroundColor: "rgba(255, 255, 255, 0.85)",
  },
});
