/**
 * Makes local tile URLs reachable from a physical device on the same network: stores the
 * Mac's LAN address as the public storage URL that get_section_state signs URLs with.
 *
 *   npm run dev:device-signing               first private IPv4 address of this machine
 *   npm run dev:device-signing -- --ip 192.168.1.20
 *   npm run dev:device-signing -- --reset    back to 127.0.0.1 (simulator)
 *
 * The app on the device also needs EXPO_PUBLIC_SUPABASE_URL=http://<ip>:55321 in .env.
 * `npm run db:reset` re-runs the seed, which sets 127.0.0.1 again.
 */
import { networkInterfaces } from "node:os";
import { parseArgs } from "node:util";

import { connect } from "./lib/supabase-target.ts";

const API_PORT = 55321;
// Storage as seen from inside the database container (Docker network).
const INTERNAL_STORAGE_URL = "http://supabase_kong_art-of-chess:8000/storage/v1";

const { values: args } = parseArgs({
  options: { ip: { type: "string" }, reset: { type: "boolean", default: false } },
  strict: true,
});

function lanAddress(): string {
  const candidates = Object.values(networkInterfaces())
    .flat()
    .filter((a) => a !== undefined && a.family === "IPv4" && !a.internal)
    .map((a) => a!.address);
  const privateIp = candidates.find((ip) => /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(ip));
  const ip = privateIp ?? candidates[0];
  if (!ip) throw new Error("No network address found; pass --ip <address>");
  return ip;
}

async function main(): Promise<void> {
  const host = args.reset ? "127.0.0.1" : (args.ip ?? lanAddress());
  if (!/^[0-9a-z.-]+$/i.test(host)) throw new Error(`Invalid --ip: ${host}`);

  const { client, serviceKey } = connect("local");
  const storageUrl = `http://${host}:${API_PORT}/storage/v1`;
  const { error } = await client.rpc("configure_storage_signing", {
    p_storage_url: storageUrl,
    p_service_role_key: serviceKey,
    p_storage_internal_url: INTERNAL_STORAGE_URL,
  });
  if (error) throw new Error(`configure_storage_signing: ${error.message}`);

  console.error(`Tile URLs now point at ${storageUrl}`);
  if (!args.reset) console.error(`For the app on the device set EXPO_PUBLIC_SUPABASE_URL=http://${host}:${API_PORT} in .env and restart Expo.`);
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
