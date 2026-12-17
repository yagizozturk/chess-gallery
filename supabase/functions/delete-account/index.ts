// delete-account (specs/027, App Store Review Guideline 5.1.1(v)): deletes the calling player.
//
// POST with the player's access token (Authorization: Bearer ...), body
//   { "apple_authorization_code"?: string }   a fresh code from Apple's sheet, for an Apple account
// → 200 { deleted: true, apple_revoked: boolean | null }   null: no Apple to revoke
//   401 { error: "unauthorized" }   500 { error: "delete_failed" }
//
// The auth user is deleted with the service role; every player table hangs off profiles → auth.users
// with on delete cascade (attempts, ledger, ratings, streaks, achievements, section state, guesses), so
// all of it goes, and the leaderboard (summed from currency_ledger) drops the player. Guests can call it
// too. verify_jwt is off (config): the token is checked here, which also works with asymmetric keys.
//
// Secrets for Apple: APPLE_TEAM_ID, APPLE_KEY_ID, APPLE_PRIVATE_KEY, APPLE_CLIENT_ID (bundle ID). Without
// them, or if Apple refuses, the account is still deleted and apple_revoked is false (logged).

import { createClient } from "npm:@supabase/supabase-js@2";

import { appleConfigFromEnv, revokeAppleAuthorization } from "./apple.ts";

function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

/** The service key: the new secret key when the project has one, else the legacy service role JWT. */
function serviceKey(): string {
  try {
    const keys = JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") ?? "{}") as Record<string, string>;
    if (keys.default) return keys.default;
  } catch {
    // Not set or not JSON: fall back.
  }
  return Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
}

Deno.serve(async (request) => {
  if (request.method !== "POST") return json(405, { error: "method_not_allowed" });

  const token = request.headers.get("Authorization")?.match(/^Bearer\s+(.+)$/i)?.[1];
  if (!token) return json(401, { error: "unauthorized" });

  const admin = createClient(Deno.env.get("SUPABASE_URL") ?? "", serviceKey(), {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  // Checks the token's signature and expiry and that its user still exists.
  const { data, error } = await admin.auth.getUser(token);
  const user = data?.user;
  if (error || !user) return json(401, { error: "unauthorized" });

  const body = (await request.json().catch(() => ({}))) as { apple_authorization_code?: unknown };
  const code = typeof body.apple_authorization_code === "string" ? body.apple_authorization_code : null;
  const hasApple = (user.identities ?? []).some((identity) => identity.provider === "apple");

  let appleRevoked: boolean | null = null;
  if (hasApple && code) {
    const config = appleConfigFromEnv((name) => Deno.env.get(name));
    if (!config) {
      appleRevoked = false;
      console.error("delete-account: Apple secrets are not set, token not revoked", user.id);
    } else {
      try {
        await revokeAppleAuthorization(config, code);
        appleRevoked = true;
      } catch (revokeError) {
        appleRevoked = false;
        console.error("delete-account: Apple revoke failed", user.id, String(revokeError));
      }
    }
  } else if (hasApple) {
    appleRevoked = false;
    console.warn("delete-account: Apple account deleted without an authorization code", user.id);
  }

  const { error: deleteError } = await admin.auth.admin.deleteUser(user.id);
  if (deleteError) {
    console.error("delete-account: delete failed", user.id, deleteError.message);
    return json(500, { error: "delete_failed" });
  }
  return json(200, { deleted: true, apple_revoked: appleRevoked });
});
