// Sign in with Apple token revocation for account deletion (App Store Review Guideline 5.1.1(v),
// specs/027). The app sends a fresh authorization code from Apple's sheet; it is exchanged for the
// app's refresh token, which is then revoked, so the app no longer appears under the player's
// "Apps Using Apple ID". Plain Web Crypto: runs on Deno (edge function) and Node (the test script).

const APPLE = "https://appleid.apple.com";

export type AppleConfig = {
  /** Apple Developer Team ID (10 characters). */
  teamId: string;
  /** ID of the Sign in with Apple key (.p8). */
  keyId: string;
  /** The .p8 file's contents (PKCS#8 PEM); literal "\n" are accepted. */
  privateKey: string;
  /** The token's audience: the app's bundle ID for native sign-in. */
  clientId: string;
};

/** The config from the function's secrets, or null when any is missing. */
export function appleConfigFromEnv(get: (name: string) => string | undefined): AppleConfig | null {
  const teamId = get("APPLE_TEAM_ID");
  const keyId = get("APPLE_KEY_ID");
  const privateKey = get("APPLE_PRIVATE_KEY");
  const clientId = get("APPLE_CLIENT_ID") || "com.chessgallery.app";
  if (!teamId || !keyId || !privateKey) return null;
  return { teamId, keyId, privateKey, clientId };
}

function base64url(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function encodeJson(value: unknown): string {
  return base64url(new TextEncoder().encode(JSON.stringify(value)));
}

function pkcs8(pem: string): Uint8Array<ArrayBuffer> {
  const body = pem
    .replace(/\\n/g, "\n")
    .replace(/-----(BEGIN|END) PRIVATE KEY-----/g, "")
    .replace(/\s+/g, "");
  return Uint8Array.from(atob(body), (char) => char.charCodeAt(0));
}

/**
 * The client secret Apple's token endpoints want: an ES256 JWT signed with the .p8 key. Web Crypto's
 * ECDSA signature is already the raw r||s form JWS uses.
 */
export async function appleClientSecret(config: AppleConfig, now = Math.floor(Date.now() / 1000)): Promise<string> {
  const header = { alg: "ES256", kid: config.keyId, typ: "JWT" };
  const payload = { iss: config.teamId, iat: now, exp: now + 300, aud: APPLE, sub: config.clientId };
  const input = `${encodeJson(header)}.${encodeJson(payload)}`;
  const key = await crypto.subtle.importKey("pkcs8", pkcs8(config.privateKey), { name: "ECDSA", namedCurve: "P-256" }, false, ["sign"]);
  const signature = await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, key, new TextEncoder().encode(input));
  return `${input}.${base64url(new Uint8Array(signature))}`;
}

type Fetch = (url: string, init: RequestInit) => Promise<Response>;

function post(fetcher: Fetch, path: string, form: Record<string, string>): Promise<Response> {
  return fetcher(`${APPLE}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams(form).toString(),
  });
}

/** Exchanges the authorization code and revokes the token it gives. Throws with Apple's answer on failure. */
export async function revokeAppleAuthorization(config: AppleConfig, code: string, fetcher: Fetch = fetch): Promise<void> {
  const clientSecret = await appleClientSecret(config);
  const exchange = await post(fetcher, "/auth/token", {
    client_id: config.clientId,
    client_secret: clientSecret,
    code,
    grant_type: "authorization_code",
  });
  if (!exchange.ok) throw new Error(`apple token exchange ${exchange.status}: ${await exchange.text()}`);
  const tokens = (await exchange.json()) as { refresh_token?: string; access_token?: string };
  const [token, hint] = tokens.refresh_token
    ? [tokens.refresh_token, "refresh_token"]
    : [tokens.access_token, "access_token"];
  if (!token) throw new Error("apple token exchange returned no token");

  const revoke = await post(fetcher, "/auth/revoke", {
    client_id: config.clientId,
    client_secret: clientSecret,
    token,
    token_type_hint: hint,
  });
  if (!revoke.ok) throw new Error(`apple revoke ${revoke.status}: ${await revoke.text()}`);
}
