import type { UserIdentity } from "@supabase/supabase-js";
import * as AppleAuthentication from "expo-apple-authentication";
import * as Crypto from "expo-crypto";
import * as Linking from "expo-linking";
import * as WebBrowser from "expo-web-browser";
import { Platform } from "react-native";

import i18n from "@/i18n";
import { supabase } from "@/lib/supabase";

// Linking keeps the anonymous user's id (and all progress) and adds a provider identity to it.
// Needs on the Supabase project: manual linking enabled, the provider enabled with its keys,
// and the callback URL (chessgallery://auth/callback; exp://... in Expo Go) in the redirect allow list.

export type LinkProvider = "apple" | "google";
export type LinkResult = { ok: true } | { ok: false; cancelled: true } | { ok: false; cancelled?: false; error: string };

export const AUTH_CALLBACK_URL = Linking.createURL("auth/callback");

export function linkedProviders(identities: UserIdentity[] | undefined): Set<string> {
  return new Set((identities ?? []).map((identity) => identity.provider));
}

export async function isAppleLinkAvailable(): Promise<boolean> {
  return Platform.OS === "ios" && (await AppleAuthentication.isAvailableAsync());
}

function readParam(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

/** Apple (iOS): native Sign in with Apple, then linkIdentity with the ID token (raw nonce to Supabase, hash to Apple). */
export async function linkApple(): Promise<LinkResult> {
  const rawNonce = Crypto.randomUUID();
  const hashedNonce = await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, rawNonce);

  let credential: AppleAuthentication.AppleAuthenticationCredential;
  try {
    credential = await AppleAuthentication.signInAsync({
      requestedScopes: [AppleAuthentication.AppleAuthenticationScope.EMAIL],
      nonce: hashedNonce,
    });
  } catch (error) {
    if (error && typeof error === "object" && "code" in error && error.code === "ERR_REQUEST_CANCELED") {
      return { ok: false, cancelled: true };
    }
    return { ok: false, error: i18n.t("settings.appleFailed") };
  }
  if (!credential.identityToken) return { ok: false, error: i18n.t("settings.appleNoToken") };

  const { error } = await supabase.auth.linkIdentity({
    provider: "apple",
    token: credential.identityToken,
    nonce: rawNonce,
  });
  return error ? { ok: false, error: error.message } : { ok: true };
}

/** Google: web OAuth (PKCE) in an auth session; the returned ?code= is exchanged for the linked session. */
export async function linkGoogle(): Promise<LinkResult> {
  const { data, error } = await supabase.auth.linkIdentity({
    provider: "google",
    options: { redirectTo: AUTH_CALLBACK_URL, skipBrowserRedirect: true },
  });
  if (error || !data.url) return { ok: false, error: error?.message ?? i18n.t("settings.googleStartFailed") };

  const result = await WebBrowser.openAuthSessionAsync(data.url, AUTH_CALLBACK_URL);
  if (result.type !== "success") return { ok: false, cancelled: true };

  const params = Linking.parse(result.url).queryParams ?? {};
  const oauthError = readParam(params.error_description) ?? readParam(params.error);
  if (oauthError) return { ok: false, error: oauthError };

  const code = readParam(params.code);
  if (!code) return { ok: false, error: i18n.t("settings.googleNoCode") };

  const exchange = await supabase.auth.exchangeCodeForSession(code);
  return exchange.error ? { ok: false, error: exchange.error.message } : { ok: true };
}
