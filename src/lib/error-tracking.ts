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
    // Offline, the native SDK keeps reports on disk and sends them once the connection is back
    // (specs/030-offline-play); room for a long flight.
    maxCacheItems: 100,
  });
}

/** Tags reports made while offline (offline play, specs/030). */
export function setErrorOffline(offline: boolean): void {
  Sentry.setTag("offline", offline ? "yes" : "no");
}

/** Sends what waits (after a sync): the native cache also goes out on its own. */
export function flushErrors(): void {
  void Sentry.flush().catch(() => undefined);
}

/** Something that should not happen but does not crash (the sync refused an attempt as invalid). */
export function reportProblem(message: string, extra?: Record<string, unknown>): void {
  Sentry.captureMessage(message, { level: "warning", extra });
}

/**
 * An error the player was told about in plain words: its own text and stack go here. `where`: the call or
 * the flow it came from.
 */
export function reportError(error: unknown, where: string): void {
  Sentry.captureException(error, { tags: { where } });
}

/** The signed-in player's id on every report (null: nobody). */
export function setErrorUser(userId: string | null): void {
  Sentry.setUser(userId ? { id: userId } : null);
}

/** Wraps the root component: errors in render are caught and reported. */
export const withErrorTracking = Sentry.wrap;
