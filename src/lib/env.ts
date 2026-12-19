// Expo inlines EXPO_PUBLIC_* at build time, so each variable must be written out in full.
function required(name: string, value: string | undefined): string {
  if (!value) {
    throw new Error(`${name} is not set. Copy .env.example to .env, fill it in and restart Expo.`);
  }
  return value;
}

function optional(value: string | undefined): string | null {
  return value?.trim() || null;
}

export const env = {
  supabaseUrl: required("EXPO_PUBLIC_SUPABASE_URL", process.env.EXPO_PUBLIC_SUPABASE_URL),
  supabaseAnonKey: required("EXPO_PUBLIC_SUPABASE_ANON_KEY", process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY),
  /** Google Sign-In (specs/027): iOS needs only the iOS ID, Android the web ID; else no Google button. */
  googleWebClientId: optional(process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID),
  googleIosClientId: optional(process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID),
  /** PostHog (specs/029): without the key there is no analytics. */
  posthogKey: optional(process.env.EXPO_PUBLIC_POSTHOG_KEY),
  posthogHost: optional(process.env.EXPO_PUBLIC_POSTHOG_HOST) ?? "https://eu.i.posthog.com",
  /** Sentry (specs/029): without the DSN errors are not reported. */
  sentryDsn: optional(process.env.EXPO_PUBLIC_SENTRY_DSN),
  /** The app's App Store page, for the share card and its text; null until the app has one. */
  appStoreUrl: optional(process.env.EXPO_PUBLIC_APP_STORE_URL),
};
