import type { ConfigContext, ExpoConfig } from "expo/config";

// app.json holds the app's config; this adds what comes from .env (Expo loads it before reading this
// file). Google Sign-In needs the iOS client ID reversed as a URL scheme; without the ID the plugin is
// left out, so prebuild works and the app simply has no Google button (specs/027).
// Sentry's plugin adds the build phases that upload source maps and debug symbols (specs/029); without
// SENTRY_ORG and SENTRY_PROJECT it is left out and builds need no Sentry token.
export default ({ config }: ConfigContext): ExpoConfig => {
  const iosClientId = process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID;
  const plugins: ExpoConfig["plugins"] = [...(config.plugins ?? [])];
  if (iosClientId) {
    plugins.push(["@react-native-google-signin/google-signin", { iosUrlScheme: googleIosUrlScheme(iosClientId) }]);
  }
  const sentry = sentryPlugin(process.env.SENTRY_ORG, process.env.SENTRY_PROJECT);
  if (sentry) plugins.push(sentry);
  return { ...config, name: config.name ?? "Chess Gallery", slug: config.slug ?? "chess-gallery", plugins };
};

const GOOGLE_SUFFIX = ".apps.googleusercontent.com";

/**
 * The URL scheme Google Sign-In returns to on iOS: the iOS client ID reversed,
 * "123-abc.apps.googleusercontent.com" → "com.googleusercontent.apps.123-abc".
 */
export function googleIosUrlScheme(iosClientId: string): string {
  const id = iosClientId.trim();
  if (!id.endsWith(GOOGLE_SUFFIX)) throw new Error(`EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID must end with ${GOOGLE_SUFFIX}`);
  return `com.googleusercontent.apps.${id.slice(0, -GOOGLE_SUFFIX.length)}`;
}

/**
 * Sentry's config plugin, when the build knows where to upload. The token is never here: the upload
 * reads SENTRY_AUTH_TOKEN (an EAS secret, or .env.sentry-build-plugin for a local Xcode build).
 */
export function sentryPlugin(organization: string | undefined, project: string | undefined): [string, Record<string, string>] | null {
  const org = organization?.trim();
  const slug = project?.trim();
  if (!org || !slug) return null;
  return ["@sentry/react-native/expo", { organization: org, project: slug, url: "https://sentry.io/" }];
}
