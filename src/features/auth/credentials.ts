import { GoogleSignin, isErrorWithCode, statusCodes } from "@react-native-google-signin/google-signin";
import * as AppleAuthentication from "expo-apple-authentication";
import * as Crypto from "expo-crypto";
import { Platform } from "react-native";

import i18n from "@/i18n";
import { env } from "@/lib/env";

// Native sign-in sheets that hand back an ID token for Supabase (specs/027). Nothing here talks to
// Supabase: account.ts decides whether the token links, switches or deletes.

export type AccountProvider = "apple" | "google";

export const PROVIDER_NAMES: Record<AccountProvider, string> = { apple: "Apple", google: "Google" };

/** An ID token from the provider; nonce is the raw value whose SHA-256 the token carries (Apple). */
export type ProviderCredential = {
  provider: AccountProvider;
  token: string;
  nonce?: string;
  /** Apple only: the one-time code delete-account exchanges for a token to revoke. */
  authorizationCode?: string | null;
};

export type CredentialResult =
  | { ok: true; credential: ProviderCredential }
  | { ok: false; cancelled: true }
  | { ok: false; cancelled?: false; error: string };

const CANCELLED = { ok: false, cancelled: true } as const;

function failure(error: string): CredentialResult {
  return { ok: false, error };
}

export async function isAppleAvailable(): Promise<boolean> {
  return Platform.OS === "ios" && (await AppleAuthentication.isAvailableAsync());
}

/**
 * Google needs its client ID in .env: on iOS the iOS one (its URL scheme is in the native build), on
 * Android the web one (the only way Android hands back an ID token).
 */
export function isGoogleAvailable(): boolean {
  return Platform.OS === "ios" ? !!env.googleIosClientId : !!env.googleWebClientId;
}

/**
 * Sign in with Apple. The SHA-256 of a random nonce goes to Apple and comes back inside the ID token;
 * Supabase gets the raw nonce and checks the two match, so a stolen token cannot be replayed.
 */
export async function appleCredential(scopes = [AppleAuthentication.AppleAuthenticationScope.EMAIL]): Promise<CredentialResult> {
  const rawNonce = Crypto.randomUUID();
  const hashedNonce = await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, rawNonce);
  let credential: AppleAuthentication.AppleAuthenticationCredential;
  try {
    credential = await AppleAuthentication.signInAsync({ requestedScopes: scopes, nonce: hashedNonce });
  } catch (error) {
    if (isErrorWithCode(error) && error.code === "ERR_REQUEST_CANCELED") return CANCELLED;
    return failure(i18n.t("account.appleFailed"));
  }
  if (!credential.identityToken) return failure(i18n.t("account.noToken", { provider: "Apple" }));
  return {
    ok: true,
    credential: {
      provider: "apple",
      token: credential.identityToken,
      nonce: rawNonce,
      authorizationCode: credential.authorizationCode,
    },
  };
}

let googleConfigured = false;

function configureGoogle() {
  if (googleConfigured) return;
  GoogleSignin.configure({
    webClientId: env.googleWebClientId ?? undefined,
    iosClientId: env.googleIosClientId ?? undefined,
  });
  googleConfigured = true;
}

/**
 * Google's native sheet. The token's audience is the web client ID when there is one, otherwise (iOS
 * only) the iOS client ID; Supabase's Google provider must list it under Client IDs. The free SDK
 * cannot pass a nonce on iOS, but its token carries one: Supabase needs "Skip nonce checks" on for Google.
 */
export async function googleCredential(): Promise<CredentialResult> {
  if (!isGoogleAvailable()) return failure(i18n.t("account.googleMissing"));
  configureGoogle();
  try {
    if (Platform.OS === "android") await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
    // Always offer the account picker, not the account used last time.
    if (GoogleSignin.hasPreviousSignIn()) await GoogleSignin.signOut();
    const response = await GoogleSignin.signIn();
    if (response.type === "cancelled") return CANCELLED;
    const token = response.data.idToken;
    if (!token) return failure(i18n.t("account.noToken", { provider: "Google" }));
    return { ok: true, credential: { provider: "google", token } };
  } catch (error) {
    if (isErrorWithCode(error) && error.code === statusCodes.SIGN_IN_CANCELLED) return CANCELLED;
    if (isErrorWithCode(error) && error.code === statusCodes.IN_PROGRESS) return CANCELLED;
    return failure(error instanceof Error ? error.message : i18n.t("account.googleFailed"));
  }
}

export function providerCredential(provider: AccountProvider): Promise<CredentialResult> {
  return provider === "apple" ? appleCredential() : googleCredential();
}

/** Forget the Google account on this device (sign-out), and with revoke also the app's access to it. */
export async function forgetGoogle({ revoke }: { revoke: boolean }): Promise<void> {
  if (!isGoogleAvailable()) return;
  configureGoogle();
  try {
    if (revoke) {
      // After a restart the SDK knows the account but has not loaded it: revoking needs it loaded.
      if (GoogleSignin.hasPreviousSignIn() && !GoogleSignin.getCurrentUser()) await GoogleSignin.signInSilently();
      await GoogleSignin.revokeAccess();
    }
    await GoogleSignin.signOut();
  } catch {
    // Not signed in to Google on this device: nothing to forget.
  }
}
