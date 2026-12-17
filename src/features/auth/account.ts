import { isIdentityTaken, linkedProviders } from "@/features/auth/account-rules";
import {
  type AccountProvider,
  appleCredential,
  forgetGoogle,
  isAppleAvailable,
  type ProviderCredential,
  providerCredential,
} from "@/features/auth/credentials";
import i18n from "@/i18n";
import { supabase } from "@/lib/supabase";

// The account flows against Supabase (specs/027). Needs on the project: anonymous sign-ins, manual
// linking, the Apple and Google providers (Google with "Skip nonce checks"), and the delete-account
// edge function. AuthProvider follows the session: a sign-out or a deletion lands on a new guest.

export type ConnectOutcome =
  | { kind: "linked" }
  | { kind: "cancelled" }
  /** The identity belongs to another player: the caller asks, then switchAccount(credential). */
  | { kind: "taken"; credential: ProviderCredential }
  | { kind: "error"; message: string };

/**
 * Saves the signed-in player under an Apple/Google identity: the identity is linked to this user, so
 * the id and every row of progress stay as they are. No new account is opened.
 */
export async function connectAccount(provider: AccountProvider): Promise<ConnectOutcome> {
  const result = await providerCredential(provider);
  if (!result.ok) return result.cancelled ? { kind: "cancelled" } : { kind: "error", message: result.error };
  const { credential } = result;
  const { error } = await supabase.auth.linkIdentity({ provider, token: credential.token, nonce: credential.nonce });
  if (!error) return { kind: "linked" };
  if (isIdentityTaken(error)) return { kind: "taken", credential };
  return { kind: "error", message: error.message };
}

/**
 * Signs in to the account that owns the identity, with the token just used. A guest left behind is
 * deleted with its own (still valid) token: it could never be reached again, and would stay on the
 * leaderboard. A saved account left behind stays; the player can sign back in to it.
 */
export async function switchAccount(credential: ProviderCredential): Promise<{ ok: true } | { ok: false; error: string }> {
  const previous = (await supabase.auth.getSession()).data.session;
  const { error } = await supabase.auth.signInWithIdToken({
    provider: credential.provider,
    token: credential.token,
    nonce: credential.nonce,
  });
  if (error) return { ok: false, error: error.message };
  if (previous?.user.is_anonymous) {
    void invokeDeleteAccount({}, previous.access_token).then((result) => {
      if (!result.ok) console.warn("[account] the guest left behind was not deleted:", result.error);
    });
  }
  return { ok: true };
}

/** Signs out on this device only; AuthProvider then starts a new guest (onboarding). */
export async function signOut(): Promise<void> {
  await forgetGoogle({ revoke: false });
  await supabase.auth.signOut({ scope: "local" });
}

export type DeleteOutcome =
  | { kind: "deleted"; appleRevoked: boolean | null }
  | { kind: "cancelled" }
  | { kind: "error"; message: string };

/**
 * Deletes the player and all their data (delete-account), then signs out here so a new guest starts.
 * With Apple linked the player confirms with Apple once more: its one-time code lets the server revoke
 * the app's Apple tokens. Cancelling that sheet deletes nothing.
 */
export async function deleteAccount(): Promise<DeleteOutcome> {
  const user = (await supabase.auth.getSession()).data.session?.user;
  if (!user) return { kind: "error", message: i18n.t("account.noSession") };
  const providers = linkedProviders(user.identities);

  let appleCode: string | undefined;
  if (providers.includes("apple") && (await isAppleAvailable())) {
    const apple = await appleCredential([]);
    if (!apple.ok) return apple.cancelled ? { kind: "cancelled" } : { kind: "error", message: apple.error };
    appleCode = apple.credential.authorizationCode ?? undefined;
  }

  const result = await invokeDeleteAccount(appleCode ? { apple_authorization_code: appleCode } : {});
  if (!result.ok) return { kind: "error", message: result.error };

  if (providers.includes("google")) await forgetGoogle({ revoke: true });
  // The user is gone on the server: this only clears the device (a 401/404 from logout is ignored).
  await supabase.auth.signOut({ scope: "local" });
  return { kind: "deleted", appleRevoked: result.appleRevoked };
}

type DeleteResponse = { deleted: boolean; apple_revoked: boolean | null };

/** The delete-account edge function, as the signed-in user or as the user of accessToken. */
async function invokeDeleteAccount(
  body: { apple_authorization_code?: string },
  accessToken?: string,
): Promise<{ ok: true; appleRevoked: boolean | null } | { ok: false; error: string }> {
  const { data, error } = await supabase.functions.invoke<DeleteResponse>("delete-account", {
    body,
    headers: accessToken ? { Authorization: `Bearer ${accessToken}` } : undefined,
  });
  if (error || !data?.deleted) return { ok: false, error: error?.message ?? i18n.t("account.deleteFailed") };
  return { ok: true, appleRevoked: data.apple_revoked };
}
