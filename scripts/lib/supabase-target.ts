import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";

import { createClient, type SupabaseClient } from "@supabase/supabase-js";

export type Target = "local" | "remote";

export function parseTarget(value: string | undefined): Target {
  if (value === "local" || value === "remote") return value;
  throw new Error("--target must be local or remote");
}

export type Connection = { client: SupabaseClient; url: string; serviceKey: string };

/**
 * Service-role client for a target:
 *   local   URL and service key from `supabase status` (the local stack must be running)
 *   remote  SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY from .env
 */
export function connect(target: Target): Connection {
  let url: string | undefined;
  let serviceKey: string | undefined;

  if (target === "local") {
    const status = spawnSync("npx", ["supabase", "status", "-o", "json"], { encoding: "utf8" });
    const json = status.stdout.slice(status.stdout.indexOf("{"), status.stdout.lastIndexOf("}") + 1);
    if (status.status !== 0 || !json) throw new Error("Could not read `supabase status`; is the local stack running (npm run db:start)?");
    const info = JSON.parse(json) as Record<string, string>;
    url = info.API_URL;
    serviceKey = info.SERVICE_ROLE_KEY ?? info.SECRET_KEY;
  } else {
    if (existsSync(".env")) process.loadEnvFile(".env");
    url = process.env.SUPABASE_URL;
    serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  }

  if (!url || !serviceKey) {
    throw new Error(
      target === "local"
        ? "supabase status did not give API_URL and SERVICE_ROLE_KEY"
        : "Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in .env (see .env.example)",
    );
  }

  const client = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
  return { client, url, serviceKey };
}
