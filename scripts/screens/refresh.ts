/**
 * Takes every picture of the screen map (docs/screens) again:
 *
 *   npm run screens                       everything
 *   npm run screens -- 03-puzzle 04-sonuc only these flows
 *   npm run screens -- --no-build         with the app of the last run (nothing in the app has changed)
 *
 * It starts a local Supabase stack of its own (stack.ts), builds the app against it, installs it on a
 * simulator of its own (simulator.ts), runs the Maestro flows (flows/) through the proxy (proxy.ts), and
 * stops what it started. The cloud and the everyday local stack are never touched, nor is the app's code.
 * A flow that fails keeps its old pictures; the others go on, and the command ends with an error.
 */
import { spawn, spawnSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, readdirSync, rmSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

import { FLOWS } from "./names.ts";
import { seedRivals } from "./players.ts";
import { startProxy } from "./proxy.ts";
import { DOCS, publish } from "./publish.ts";
import { bootSimulator, buildApp, installApp, shutdownSimulator } from "./simulator.ts";
import { startStack, stopStack } from "./stack.ts";

const WORK = ".screens/run";

function fail(message: string): never {
  console.error(message);
  process.exit(1);
}

/** Maestro and the Java it runs on, wherever they were installed. */
function findMaestro(): { maestro: string; env: NodeJS.ProcessEnv } {
  const onPath = spawnSync("which", ["maestro"], { encoding: "utf8" }).stdout.trim();
  const maestro = [onPath, join(homedir(), ".maestro/bin/maestro")].find((path) => path && existsSync(path));
  if (!maestro) fail("Maestro is not installed: https://docs.maestro.dev (docs/screens/README.md)");
  const java = [
    process.env.JAVA_HOME,
    "/opt/homebrew/opt/openjdk@17/libexec/openjdk.jdk/Contents/Home",
    "/usr/local/opt/openjdk@17/libexec/openjdk.jdk/Contents/Home",
    spawnSync("/usr/libexec/java_home", ["-v", "17+"], { encoding: "utf8" }).stdout.trim(),
  ].find((path) => path && existsSync(join(path, "bin/java")));
  if (!java) fail("Java 17 is not installed: brew install openjdk@17 (docs/screens/README.md)");
  return { maestro, env: { ...process.env, JAVA_HOME: java, MAESTRO_CLI_NO_ANALYTICS: "1", MAESTRO_CLI_ANALYSIS_NOTIFICATION_DISABLED: "true" } };
}

/** The app counts as offline when it cannot reach this address (NetInfo's default), whatever Supabase says. */
async function checkOnline(): Promise<void> {
  const online = await fetch("https://clients3.google.com/generate_204", { signal: AbortSignal.timeout(10_000) }).then(
    (response) => response.status === 204,
    () => false,
  );
  if (!online) fail("No internet: the app would only show its offline screens.");
}

/** Runs one flow; its pictures end up in `shots` (the proxy puts its own there while it runs). */
async function runFlow(flow: string, simulator: string, shots: string): Promise<boolean> {
  const { maestro, env } = findMaestro();
  const output = join(WORK, "maestro", flow);
  rmSync(output, { recursive: true, force: true });
  rmSync(join(shots, flow), { recursive: true, force: true });
  mkdirSync(join(shots, flow), { recursive: true });
  // Not spawnSync: the proxy answers from this process.
  const code = await new Promise<number | null>((resolve, reject) => {
    const args = ["--device", simulator, "test", "--test-output-dir", output, `scripts/screens/flows/${flow}.yaml`];
    spawn(maestro, args, { env, stdio: ["ignore", "inherit", "inherit"] }).once("error", reject).once("exit", resolve);
  });
  for (const run of readdirSync(output)) {
    const taken = join(output, run, flow, "takeScreenshot");
    if (existsSync(taken)) for (const file of readdirSync(taken)) copyFileSync(join(taken, file), join(shots, flow, file));
  }
  const missing = Object.keys(FLOWS[flow]!.shots).filter((shot) => !existsSync(join(shots, flow, `${shot}.png`)));
  if (code === 0 && missing.length > 0) console.error(`${flow}: no picture of ${missing.join(", ")}`);
  return code === 0 && missing.length === 0;
}

const args = process.argv.slice(2);
const wanted = args.filter((arg) => !arg.startsWith("--"));
const unknown = [...wanted.filter((flow) => !FLOWS[flow]), ...args.filter((arg) => arg.startsWith("--") && arg !== "--no-build")];
if (unknown.length > 0) fail(`Unknown: ${unknown.join(", ")}. Flows: ${Object.keys(FLOWS).join(", ")}`);
const flows = wanted.length > 0 ? Object.keys(FLOWS).filter((flow) => wanted.includes(flow)) : Object.keys(FLOWS);

findMaestro();
if (spawnSync("docker", ["info"], { stdio: "ignore" }).status !== 0) fail("Docker is not running.");
await checkOnline();

const shots = join(WORK, "shots");
const failed: string[] = [];
let proxy: Awaited<ReturnType<typeof startProxy>> | null = null;
try {
  console.log("Local Supabase…");
  const { anonKey } = startStack();
  seedRivals();
  const simulator = bootSimulator();
  if (!args.includes("--no-build")) {
    console.log("Building the app (minutes)…");
    buildApp(simulator, anonKey);
  }
  installApp(simulator, anonKey);
  proxy = await startProxy({ simulator, shots });
  for (const flow of flows) {
    // Once more after a failure: a slow moment of the Mac is the usual reason.
    if ((await runFlow(flow, simulator, shots)) || (await runFlow(flow, simulator, shots))) await publish(flow, shots);
    else failed.push(flow);
  }
} finally {
  await proxy?.close();
  shutdownSimulator();
  stopStack();
}
if (failed.length > 0) fail(`Failed, old pictures kept: ${failed.join(", ")} (Maestro's own pictures and logs: ${WORK}/maestro)`);
console.log(`Done: ${flows.length} flows in ${DOCS}`);
