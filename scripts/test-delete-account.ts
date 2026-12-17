// End-to-end check of the delete-account edge function on the local stack (specs/027), and of its Apple
// client secret and revoke calls (no network: a fake Apple).
//
//   npm run db:start          (serves supabase/functions; a stack started before the function existed needs
//                             `supabase stop && supabase start`, or `npx supabase functions serve` meanwhile)
//   npm run test:delete-account
//
// Local only: it creates and deletes throwaway guests.

import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { generateKeyPairSync, verify } from "node:crypto";

import { createClient } from "@supabase/supabase-js";

import { appleClientSecret, appleConfigFromEnv, revokeAppleAuthorization } from "../supabase/functions/delete-account/apple.ts";

let passed = 0;
async function check(name: string, run: () => Promise<void> | void) {
  await run();
  passed += 1;
  console.log(`ok ${passed} - ${name}`);
}

function decode(part: string): Record<string, unknown> {
  return JSON.parse(Buffer.from(part, "base64url").toString("utf8")) as Record<string, unknown>;
}

// ---------- Apple, offline ----------

const { privateKey, publicKey } = generateKeyPairSync("ec", { namedCurve: "P-256" });
const pem = privateKey.export({ type: "pkcs8", format: "pem" }).toString();
const config = { teamId: "TEAM123456", keyId: "KEY1234567", privateKey: pem, clientId: "com.chessgallery.app" };

await check("Apple client secret is an ES256 JWT Apple accepts the shape of", async () => {
  const secret = await appleClientSecret(config, 1_800_000_000);
  const [header, payload, signature] = secret.split(".");
  assert.deepEqual(decode(header!), { alg: "ES256", kid: "KEY1234567", typ: "JWT" });
  assert.deepEqual(decode(payload!), {
    iss: "TEAM123456",
    iat: 1_800_000_000,
    exp: 1_800_000_300,
    aud: "https://appleid.apple.com",
    sub: "com.chessgallery.app",
  });
  const valid = verify(
    "sha256",
    Buffer.from(`${header}.${payload}`),
    { key: publicKey, dsaEncoding: "ieee-p1363" },
    Buffer.from(signature!, "base64url"),
  );
  assert.equal(valid, true, "signature verifies with the key's public half");
});

await check("a .p8 pasted with literal \\n still signs", async () => {
  const escaped = { ...config, privateKey: pem.replace(/\n/g, "\\n") };
  assert.match(await appleClientSecret(escaped), /^[\w-]+\.[\w-]+\.[\w-]+$/);
});

await check("config from secrets: all three needed, bundle ID by default", () => {
  const env: Record<string, string> = { APPLE_TEAM_ID: "T", APPLE_KEY_ID: "K", APPLE_PRIVATE_KEY: "P" };
  assert.deepEqual(appleConfigFromEnv((name) => env[name]), { teamId: "T", keyId: "K", privateKey: "P", clientId: "com.chessgallery.app" });
  assert.equal(appleConfigFromEnv((name) => (name === "APPLE_KEY_ID" ? undefined : env[name])), null);
});

await check("revoke: the code is exchanged, then the refresh token revoked", async () => {
  const calls: { url: string; form: URLSearchParams }[] = [];
  const fakeApple = async (url: string, init: RequestInit) => {
    calls.push({ url, form: new URLSearchParams(String(init.body)) });
    if (url.endsWith("/auth/token")) return Response.json({ access_token: "at", refresh_token: "rt", id_token: "x" });
    return new Response(null, { status: 200 });
  };
  await revokeAppleAuthorization(config, "the-code", fakeApple);
  assert.equal(calls.length, 2);
  assert.equal(calls[0]!.url, "https://appleid.apple.com/auth/token");
  assert.equal(calls[0]!.form.get("grant_type"), "authorization_code");
  assert.equal(calls[0]!.form.get("code"), "the-code");
  assert.equal(calls[0]!.form.get("client_id"), "com.chessgallery.app");
  assert.ok(calls[0]!.form.get("client_secret"));
  assert.equal(calls[1]!.url, "https://appleid.apple.com/auth/revoke");
  assert.equal(calls[1]!.form.get("token"), "rt");
  assert.equal(calls[1]!.form.get("token_type_hint"), "refresh_token");
});

await check("revoke: Apple refusing the code is an error (the function logs it and still deletes)", async () => {
  const refusing = async () => Response.json({ error: "invalid_grant" }, { status: 400 });
  await assert.rejects(revokeAppleAuthorization(config, "old-code", refusing), /apple token exchange 400/);
});

// ---------- The function on the local stack ----------

const status = spawnSync("npx", ["supabase", "status", "-o", "json"], { encoding: "utf8" });
const info = JSON.parse(status.stdout.slice(status.stdout.indexOf("{"), status.stdout.lastIndexOf("}") + 1)) as Record<string, string>;
const url = info.API_URL!;
const anonKey = info.ANON_KEY ?? info.PUBLISHABLE_KEY!;
const admin = createClient(url, info.SERVICE_ROLE_KEY ?? info.SECRET_KEY!, { auth: { persistSession: false, autoRefreshToken: false } });
const endpoint = `${url}/functions/v1/delete-account`;

function callDelete(token: string | null, body: unknown = {}) {
  return fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json", apikey: anonKey, ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: JSON.stringify(body),
  });
}

async function newGuest() {
  const client = createClient(url, anonKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data, error } = await client.auth.signInAnonymously();
  assert.ifError(error);
  const session = data.session!;
  const onboarding = await client.rpc("complete_onboarding", { p_start_level: "medium", p_display_name: `Delete Test ${crypto.randomUUID().slice(0, 8)}` });
  assert.ifError(onboarding.error);
  return { client, session };
}

await check("no token, or a bad one: 401 and nothing deleted", async () => {
  assert.equal((await callDelete(null)).status, 401);
  assert.equal((await callDelete("not-a-jwt")).status, 401);
});

await check("a guest deletes itself: the auth user, profile and rating are gone", async () => {
  const { session } = await newGuest();
  const userId = session.user.id;
  assert.ok((await admin.from("player_ratings").select("user_id").eq("user_id", userId)).data?.length, "rating before");

  const response = await callDelete(session.access_token);
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { deleted: true, apple_revoked: null });

  const user = await admin.auth.admin.getUserById(userId);
  assert.ok(user.error || !user.data.user, "auth user deleted");
  assert.equal((await admin.from("profiles").select("id").eq("id", userId)).data?.length, 0, "profile deleted");
  assert.equal((await admin.from("player_ratings").select("user_id").eq("user_id", userId)).data?.length, 0, "rating deleted");

  assert.equal((await callDelete(session.access_token)).status, 401, "the token of a deleted user is refused");
});

await check("switching accounts: the guest left behind is deleted with its own token, the new one is untouched", async () => {
  const left = await newGuest();
  const current = await newGuest();
  // As the app does it: the client is signed in as the new account, the old guest's token goes in the header.
  const { data, error } = await current.client.functions.invoke<{ deleted: boolean }>("delete-account", {
    body: {},
    headers: { Authorization: `Bearer ${left.session.access_token}` },
  });
  assert.ifError(error);
  assert.equal(data?.deleted, true);
  assert.equal((await admin.from("profiles").select("id").eq("id", left.session.user.id)).data?.length, 0);
  assert.equal((await admin.from("profiles").select("id").eq("id", current.session.user.id)).data?.length, 1);
  await callDelete(current.session.access_token);
});

await check("a code for a guest without Apple is ignored (apple_revoked null)", async () => {
  const { session } = await newGuest();
  const response = await callDelete(session.access_token, { apple_authorization_code: "unused" });
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { deleted: true, apple_revoked: null });
});

console.log(`\n${passed} checks passed`);
