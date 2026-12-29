/**
 * The local Supabase stack of the screen map (npm run screens): a second stack beside the everyday one,
 * with its own project id, ports and volumes, so the players made here never touch the developer's data.
 * Its working folder is .screens/local (git-ignored), written anew from supabase/ on every start.
 */
import { spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";

export const PROJECT_ID = "chess-gallery-screens";
/** What the app is built against: the proxy (proxy.ts) in front of the stack. */
export const PROXY_PORT = 56420;
export const API_PORT = 56421;
export const DB_CONTAINER = `supabase_db_${PROJECT_ID}`;
export const PROXY_URL = `http://127.0.0.1:${PROXY_PORT}`;
export const API_URL = `http://127.0.0.1:${API_PORT}`;

const WORKDIR = ".screens/local";
/** Not needed for a screenshot; without them the stack starts sooner. */
const EXCLUDE = "studio,imgproxy,logflare,vector,mailpit,postgres-meta,supavisor,realtime";

function run(command: string, args: string[], env: Record<string, string> = {}): void {
  const { status } = spawnSync(command, args, { stdio: ["ignore", "inherit", "inherit"], env: { ...process.env, ...env } });
  if (status !== 0) throw new Error(`${command} ${args.join(" ")} failed`);
}

function replaced(text: string, from: string | RegExp, to: string): string {
  const next = text.replace(from, to);
  if (next === text) throw new Error(`supabase/ has changed: "${from}" not found (scripts/screens/stack.ts)`);
  return next;
}

/** supabase/ copied with another project id and other ports (55xxx → 56xxx). */
function writeWorkdir(): void {
  mkdirSync(`${WORKDIR}/supabase`, { recursive: true });
  rmSync(`${WORKDIR}/supabase/migrations`, { recursive: true, force: true });
  // functions/ is written over, never deleted: Docker mounts it, and a folder made again under the same
  // name keeps the edge runtime from starting ("must be a directory").
  for (const name of ["migrations", "functions"]) cpSync(`supabase/${name}`, `${WORKDIR}/supabase/${name}`, { recursive: true });
  let config = readFileSync("supabase/config.jsonc", "utf8");
  config = replaced(config, /"project_id":\s*"[^"]+"/, `"project_id": "${PROJECT_ID}"`);
  config = replaced(config, /\b553(\d\d)\b/g, "564$1");
  config = replaced(config, /"inspector_port":\s*\d+/, '"inspector_port": 8284');
  // Every scene signs up a new guest, from one address.
  config = replaced(config, /"anonymous_users":\s*\d+/, '"anonymous_users": 1000');
  writeFileSync(`${WORKDIR}/supabase/config.jsonc`, config);
  let seed = readFileSync("supabase/seed.sql", "utf8");
  seed = replaced(seed, "http://127.0.0.1:55321/", `${API_URL}/`);
  seed = replaced(seed, /supabase_kong_[a-z-]+:8000/, `supabase_kong_${PROJECT_ID}:8000`);
  writeFileSync(`${WORKDIR}/supabase/seed.sql`, seed);
}

/** The stack's keys, read from the CLI; refuses anything that is not this stack. */
export function stackKeys(): { anonKey: string; serviceKey: string } | null {
  if (!existsSync(`${WORKDIR}/supabase/config.jsonc`)) return null;
  const status = spawnSync("npx", ["supabase", "status", "-o", "json", "--workdir", WORKDIR], { encoding: "utf8" });
  const json = status.stdout.slice(status.stdout.indexOf("{"), status.stdout.lastIndexOf("}") + 1);
  if (status.status !== 0 || !json) return null;
  const info = JSON.parse(json) as Record<string, string>;
  if (info.API_URL !== API_URL) throw new Error(`Expected the screens stack on ${API_URL}, got ${info.API_URL}`);
  return { anonKey: info.ANON_KEY!, serviceKey: info.SERVICE_ROLE_KEY! };
}

/** The content the map needs, from the repo's own files and scripts. Each is safe to run again. */
function syncContent(): void {
  const env = { SUPABASE_WORKDIR: WORKDIR };
  run("npx", ["tsx", "scripts/seed-images.ts"], env);
  for (const script of ["paintings", "gates", "section-names", "decorations", "figures", "painting-descriptions", "painting-facts", "bonus-wheels", "famous-games", "openings"]) {
    run("npx", ["tsx", `scripts/sync-${script}.ts`, "--target", "local"], env);
  }
  run("npx", ["tsx", "scripts/generate-bonus-games.ts", "--target", "local"], env);
}

/** Starts the stack from nothing: today's migrations, the seed, the paintings. */
export function startStack(): { anonKey: string; serviceKey: string } {
  // The folder first: in a new checkout there is none yet, and the last run's data would come back without today's migrations.
  writeWorkdir();
  stopStack({ keepData: false });
  run("npx", ["supabase", "start", "--workdir", WORKDIR, "-x", EXCLUDE]);
  const keys = stackKeys();
  if (!keys) throw new Error("The screens stack did not start");
  syncContent();
  return keys;
}

/** Stops it. Its data (its own volumes) stays to be looked at, until the next start drops it. */
export function stopStack({ keepData = true } = {}): void {
  if (!existsSync(`${WORKDIR}/supabase/config.jsonc`)) return;
  run("npx", ["supabase", "stop", ...(keepData ? [] : ["--no-backup"]), "--workdir", WORKDIR]);
}

/** Runs SQL as postgres in this stack's own container; returns the rows as text (unaligned, | between columns). */
export function sql(query: string): string {
  const { status, stdout, stderr } = spawnSync(
    "docker",
    ["exec", "-i", DB_CONTAINER, "psql", "-U", "postgres", "-v", "ON_ERROR_STOP=1", "-qAt"],
    { input: query, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 },
  );
  if (status !== 0) throw new Error(`SQL failed: ${stderr}\n${query}`);
  return stdout.trim();
}
