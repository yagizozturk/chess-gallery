/**
 * The simulator of the screen map (npm run screens) and the app on it: its own iPhone, in English, with a
 * fixed clock in the status bar, and a Release build that knows only the screens stack.
 */
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

import { PROXY_URL } from "./stack.ts";

export const APP_ID = "com.chessgallery.app";
const NAME = "Chess Gallery Screens";
const DEVICE_TYPE = "com.apple.CoreSimulator.SimDeviceType.iPhone-17-Pro";
/** Outside the repo: Metro and Jest would crawl it. */
const DERIVED_DATA = join(homedir(), "Library/Caches/chess-gallery-screens/DerivedData");
const APP = join(DERIVED_DATA, "Build/Products/Release-iphonesimulator/ChessGallery.app");

function simctl(...args: string[]): string {
  const { status, stdout, stderr } = spawnSync("xcrun", ["simctl", ...args], { encoding: "utf8" });
  if (status !== 0) throw new Error(`simctl ${args.join(" ")}: ${stderr.trim()}`);
  return stdout.trim();
}

type Device = { name: string; udid: string; state: string };

function find(): Device | undefined {
  const { devices } = JSON.parse(simctl("list", "devices", "available", "-j")) as { devices: Record<string, Device[]> };
  return Object.values(devices).flat().find((device) => device.name === NAME);
}

/** Boots the simulator (made the first time) and returns its id. */
export function bootSimulator(): string {
  const id = find()?.udid ?? simctl("create", NAME, DEVICE_TYPE);
  if (find()?.state !== "Booted") simctl("boot", id);
  simctl("bootstatus", id, "-b");
  const language = ["-g", "AppleLanguages"];
  // A new simulator takes the Mac's languages.
  if (!/^\(\s*"?en-US/.test(simctl("spawn", id, "defaults", "read", ...language))) {
    simctl("spawn", id, "defaults", "write", ...language, "-array", "en-US");
    simctl("spawn", id, "defaults", "write", "-g", "AppleLocale", "-string", "en_US");
    // The system's own texts (alerts, the share sheet) follow after a restart.
    simctl("shutdown", id);
    simctl("boot", id);
    simctl("bootstatus", id, "-b");
  }
  // The Mac's keyboards come back at every boot, and the last one used stays: English, after each.
  const keyboard = "en_US@sw=QWERTY;hw=Automatic";
  const keyboardSettings = ["spawn", id, "defaults", "write", "com.apple.keyboard.preferences"];
  simctl("spawn", id, "defaults", "write", "-g", "AppleKeyboards", "-array", keyboard, "emoji@sw=Emoji");
  simctl(...keyboardSettings, "KeyboardLastUsed", "-string", keyboard);
  simctl(...keyboardSettings, "KeyboardsCurrentAndNext", "-array", keyboard, keyboard);
  simctl(...keyboardSettings, "KeyboardLastUsedForLanguage", "-dict", "ASCIICapable", keyboard, "en_US", keyboard);
  // Else the keyboard's first use shows the system's own tip over it.
  for (const domain of ["com.apple.Preferences", "com.apple.keyboard.preferences"])
    simctl("spawn", id, "defaults", "write", domain, "DidShowContinuousPathIntroduction", "-bool", "true");
  simctl("ui", id, "appearance", "dark");
  simctl("status_bar", id, "override", "--time", "9:41", "--batteryState", "charged", "--batteryLevel", "100", "--wifiBars", "3", "--cellularBars", "4");
  return id;
}

export function shutdownSimulator(): void {
  const device = find();
  if (device?.state === "Booted") simctl("shutdown", device.udid);
}

/**
 * Builds the app for the simulator. The values below win over .env, so the bundle talks only to the
 * screens stack and sends no analytics or error reports.
 */
export function buildApp(id: string, anonKey: string): void {
  if (!existsSync("ios/ChessGallery.xcworkspace")) throw new Error("ios/ is missing: run `npx expo prebuild -p ios` first");
  // The packages of an earlier device build, if there is one (rive-ios is a 500 MB clone).
  const packages = "ios/build/dd/SourcePackages";
  const { status } = spawnSync(
    "xcodebuild",
    [
      ...["-workspace", "ios/ChessGallery.xcworkspace", "-scheme", "ChessGallery", "-configuration", "Release", "-quiet"],
      ...["-sdk", "iphonesimulator", "-destination", `platform=iOS Simulator,id=${id}`, "-derivedDataPath", DERIVED_DATA],
      ...(existsSync(packages) ? ["-clonedSourcePackagesDirPath", packages] : []),
      "ONLY_ACTIVE_ARCH=YES",
    ],
    {
      stdio: ["ignore", "inherit", "inherit"],
      env: {
        ...process.env,
        EXPO_PUBLIC_SUPABASE_URL: PROXY_URL,
        EXPO_PUBLIC_SUPABASE_ANON_KEY: anonKey,
        EXPO_PUBLIC_POSTHOG_KEY: "",
        EXPO_PUBLIC_SENTRY_DSN: "",
        SENTRY_DISABLE_AUTO_UPLOAD: "true",
        EXPO_NO_TELEMETRY: "1",
      },
    },
  );
  if (status !== 0) throw new Error("xcodebuild failed");
}

/** Installs the build, unless its bundle knows any server but the screens stack. */
export function installApp(id: string, anonKey: string): void {
  const bundle = readFileSync(join(APP, "main.jsbundle")).toString("latin1");
  if (/https:\/\/[a-z]{20}\.supabase\.co/.test(bundle)) throw new Error("The build knows a cloud Supabase URL: not installed");
  if (!bundle.includes(PROXY_URL) || !bundle.includes(anonKey)) throw new Error("The build does not know the screens stack: build it again (without --no-build)");
  simctl("install", id, APP);
}
