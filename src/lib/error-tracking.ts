import * as Sentry from "@sentry/react-native";

import { env } from "@/lib/env";

// Error tracking (specs/029-growth-basics): crashes and uncaught errors go to Sentry with readable
// stack traces (source maps are uploaded at build time, app.config.ts). Off without a DSN and in dev
// builds. The player is only their Supabase user id: no IP, email or name (sendDefaultPii off).

export function initErrorTracking(): void {
  if (!env.sentryDsn) return;
  Sentry.init({
    dsn: env.sentryDsn,
    enabled: !__DEV__,
    environment: __DEV__ ? "development" : "production",
    sendDefaultPii: false,
    attachScreenshot: false,
    attachViewHierarchy: false,
  });
}

/** The signed-in player's id on every report (null: nobody). */
export function setErrorUser(userId: string | null): void {
  Sentry.setUser(userId ? { id: userId } : null);
}

/** Wraps the root component: errors in render are caught and reported. */
export const withErrorTracking = Sentry.wrap;
