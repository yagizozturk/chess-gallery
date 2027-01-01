/**
 * Writes src/features/licenses/notices.json, the data of the Licences screen (Settings → Licences).
 *
 *   npm run licenses        (about a minute: it builds the iOS and Android bundles)
 *
 * Run it after adding, removing or updating a dependency. What it lists:
 *   - every npm package that really ships: those in the production bundles (read from their source
 *     maps, so indirect dependencies are in and build tools are out) and the Expo native modules;
 *   - the third-party native libraries inside them, and the artwork and fonts (NATIVE and ART below,
 *     kept by hand; their texts are in scripts/licenses/).
 * A package without a licence file stops the script: add it to LICENSE_FROM.
 */
import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

const OUTPUT = "src/features/licenses/notices.json";

type Notice = {
  name: string;
  version?: string;
  license: string;
  url?: string;
  /** Index in `texts`: many packages share the same text. */
  text: number;
};

/** Packages published without their licence file: the text of the repository they come from. */
const LICENSE_FROM: Record<string, string> = {
  "@react-native/asset-utils": "node_modules/react-native/LICENSE",
  "@react-native/js-polyfills": "node_modules/react-native/LICENSE",
  "@react-native/normalize-colors": "node_modules/react-native/LICENSE",
  "@react-native/virtualized-lists": "node_modules/react-native/LICENSE",
  "expo-router": "node_modules/expo/LICENSE",
  "lottie-react-native": "scripts/licenses/lottie-react-native.txt",
  "metro-runtime": "scripts/licenses/metro.txt",
  "react-native-mmkv": "scripts/licenses/react-native-mmkv.txt",
  "standard-navigation": "scripts/licenses/standard-navigation.txt",
};

const ART = [
  {
    name: "Material Symbols",
    license: "Apache-2.0",
    url: "https://github.com/google/material-design-icons",
    file: "node_modules/@expo-google-fonts/material-symbols/LICENSE_FONT",
  },
  {
    // Not its name: the player finds it out after the last lesson (specs/038-learn-the-basics).
    name: "The painting in Learn the Basics",
    license: "CC0 1.0, The Met Open Access",
    url: "https://www.metmuseum.org/art/collection/search/45434",
    file: "scripts/licenses/met-open-access.txt",
  },
];

// Native code the npm packages pull in on iOS: expo-image's decoders and React Native's C++ libraries.
// Android's (Glide, OkHttp, Media3…) are to be added with the first Android release.
const NATIVE = [
  ["boost", "BSL-1.0", "https://github.com/boostorg/boost"],
  ["dav1d", "BSD-2-Clause", "https://code.videolan.org/videolan/dav1d"],
  ["double-conversion", "BSD-3-Clause", "https://github.com/google/double-conversion"],
  ["fast_float", "MIT", "https://github.com/fastfloat/fast_float"],
  ["fmt", "MIT", "https://github.com/fmtlib/fmt"],
  ["folly", "Apache-2.0", "https://github.com/facebook/folly"],
  ["glog", "BSD-3-Clause", "https://github.com/google/glog"],
  ["hermes", "MIT", "https://github.com/facebook/hermes"],
  ["libavif", "BSD-2-Clause", "https://github.com/AOMediaCodec/libavif"],
  ["libwebp", "BSD-3-Clause", "https://chromium.googlesource.com/webm/libwebp"],
  ["lottie-ios", "Apache-2.0", "https://github.com/airbnb/lottie-ios"],
  ["SDWebImage", "MIT", "https://github.com/SDWebImage/SDWebImage"],
  ["SDWebImageAVIFCoder", "MIT", "https://github.com/SDWebImage/SDWebImageAVIFCoder"],
  ["SDWebImageSVGCoder", "MIT", "https://github.com/SDWebImage/SDWebImageSVGCoder"],
  ["SDWebImageWebPCoder", "MIT", "https://github.com/SDWebImage/SDWebImageWebPCoder"],
  ["sentry-cocoa", "MIT", "https://github.com/getsentry/sentry-cocoa"],
  ["SocketRocket", "BSD-3-Clause", "https://github.com/facebookincubator/SocketRocket"],
] as const;

type SourceMap = { sources?: string[]; sections?: { map: SourceMap }[] };

function sourcesOf(map: SourceMap): string[] {
  return map.sections ? map.sections.flatMap((section) => sourcesOf(section.map)) : (map.sources ?? []);
}

/** Folders (node_modules/…) of the packages with code or assets in the production bundles. */
function bundledPackages(): Set<string> {
  const outDir = mkdtempSync(path.join(tmpdir(), "chess-gallery-licenses-"));
  try {
    execFileSync(
      "npx",
      ["expo", "export", "--platform", "ios", "--platform", "android", "--no-bytecode", "--source-maps", "--output-dir", outDir],
      { stdio: ["ignore", "ignore", "inherit"] },
    );
    const maps = readdirSync(outDir, { recursive: true, encoding: "utf8" }).filter((file) => file.endsWith(".map"));
    if (maps.length < 2) throw new Error("Expected a source map for each platform");
    const folders = new Set<string>();
    for (const file of maps) {
      for (const source of sourcesOf(JSON.parse(readFileSync(path.join(outDir, file), "utf8")) as SourceMap)) {
        const folder = /(node_modules\/(?:.*\/node_modules\/)?(?:@[^/]+\/)?[^/]+)\//.exec(source)?.[1];
        if (folder) folders.add(folder);
      }
    }
    return folders;
  } finally {
    rmSync(outDir, { recursive: true, force: true });
  }
}

/** Expo modules linked into the native app, whether or not JavaScript imports them. */
function nativeModules(): string[] {
  const output = execFileSync("npx", ["expo-modules-autolinking", "search", "--json"], { encoding: "utf8" });
  return Object.keys(JSON.parse(output) as Record<string, unknown>).map((name) => `node_modules/${name}`);
}

/** Joins lines hard-wrapped at ~80 columns, so a phone wraps them itself. Only white space changes. */
function unwrap(text: string): string {
  const lines: string[] = [];
  let wrapped = false;
  for (const line of text.split(/\r?\n/)) {
    const content = line.trim();
    const startsItem = /^([-*•]|\(?[0-9a-z]{1,2}[.)]|\([ivx]+\)|copyright\b|[-=]{3,})/i.test(content);
    if (wrapped && content && !startsItem) lines[lines.length - 1] += ` ${content}`;
    else lines.push(content);
    wrapped = content.length >= 50 && !/^[-=]+$/.test(content);
  }
  return lines.join("\n").replace(/\n{3,}/g, "\n\n").trim();
}

const texts: string[] = [];
function textIndex(file: string): number {
  const text = unwrap(readFileSync(file, "utf8"));
  const known = texts.indexOf(text);
  return known >= 0 ? known : texts.push(text) - 1;
}

function licenseFile(folder: string, name: string): string {
  const file = readdirSync(folder).find((entry) => /^(licen[cs]e|copying)(\.(md|txt))?$/i.test(entry));
  if (file) return path.join(folder, file);
  const fallback = LICENSE_FROM[name];
  if (!fallback) throw new Error(`${name} has no licence file: add it to LICENSE_FROM in scripts/generate-licenses.ts`);
  return fallback;
}

function repositoryUrl(repository: string | { url?: string } | undefined): string | undefined {
  const url = typeof repository === "string" ? repository : repository?.url;
  return url
    ?.replace(/^git\+/, "")
    .replace(/^(git|ssh):\/\/(git@)?/, "https://")
    .replace(/^git@([^:]+):/, "https://$1/")
    .replace(/^github:/, "https://github.com/")
    .replace(/^([\w-]+\/[\w.-]+)$/, "https://github.com/$1")
    .replace(/\.git$/, "");
}

function packageNotices(folders: Iterable<string>): Notice[] {
  const notices = new Map<string, Notice>();
  for (const folder of folders) {
    if (!existsSync(path.join(folder, "package.json"))) throw new Error(`Not a package: ${folder}`);
    const meta = JSON.parse(readFileSync(path.join(folder, "package.json"), "utf8")) as {
      name: string;
      version: string;
      license?: string;
      repository?: string | { url?: string };
    };
    if (!meta.license) throw new Error(`${meta.name} names no licence`);
    const url = repositoryUrl(meta.repository);
    notices.set(`${meta.name}@${meta.version}`, {
      name: meta.name,
      version: meta.version,
      license: meta.license,
      ...(url ? { url } : {}),
      text: textIndex(licenseFile(folder, meta.name)),
    });
  }
  return [...notices.values()];
}

const art: Notice[] = ART.map(({ file, ...notice }) => ({ ...notice, text: textIndex(file) }));
const libraries: Notice[] = [
  ...packageNotices(new Set([...bundledPackages(), ...nativeModules()])),
  ...NATIVE.map(([name, license, url]): Notice => ({ name, license, url, text: textIndex(`scripts/licenses/${name}.txt`) })),
].sort((a, b) => a.name.toLowerCase().localeCompare(b.name.toLowerCase(), "en") || (a.version ?? "").localeCompare(b.version ?? ""));

writeFileSync(OUTPUT, `${JSON.stringify({ art, libraries, texts }, null, 1)}\n`);
console.log(`${OUTPUT}: ${art.length} art, ${libraries.length} libraries, ${texts.length} texts`);
