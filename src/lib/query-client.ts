import { createAsyncStoragePersister } from "@tanstack/query-async-storage-persister";
import { focusManager, MutationCache, type Query, QueryCache, QueryClient } from "@tanstack/react-query";
import type { PersistQueryClientProviderProps } from "@tanstack/react-query-persist-client";
import { AppState, Platform } from "react-native";

import { isExpectedError } from "@/api/errors";
import { reportError } from "@/lib/error-tracking";
import { deviceStore } from "@/lib/kv-store";

// The screens tell the player in plain words; what really went wrong goes to Sentry from here, once per
// failed call (after its retries). Only the key's name: the rest may hold ids.
function report(error: unknown, key: readonly unknown[] | undefined): void {
  if (!isExpectedError(error)) reportError(error, String(key?.[0] ?? "mutation"));
}

export const queryClient = new QueryClient({
  queryCache: new QueryCache({ onError: (error, query) => report(error, query.queryKey) }),
  mutationCache: new MutationCache({ onError: (error, _variables, _context, mutation) => report(error, mutation.options.mutationKey) }),
  defaultOptions: {
    queries: { retry: 1, staleTime: 30_000 },
    mutations: { retry: 0 },
  },
});

// React Native has no window focus: treat "app came to the foreground" as focus, so stale queries
// (profile, the journey and its signed tile URLs) refetch when the player returns.
if (Platform.OS !== "web") {
  AppState.addEventListener("change", (state) => focusManager.setFocused(state === "active"));
}

// Offline play (specs/030-offline-play): what an offline launch needs is kept on the device: the profile
// (onboarding or the app), the rating, how the lessons ended and the journey. Nothing that assigns or
// changes by the minute.
const PERSISTED = new Set(["profile", "rating", "basics", "journey"]);
/** An offline trip may be long: what was kept stays usable this long. */
const PERSIST_MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000;

for (const key of PERSISTED) queryClient.setQueryDefaults([key], { gcTime: PERSIST_MAX_AGE_MS });

export const persistOptions: PersistQueryClientProviderProps["persistOptions"] = {
  persister: createAsyncStoragePersister({
    storage: {
      getItem: async (key) => deviceStore().getString(key) ?? null,
      setItem: async (key, value) => deviceStore().set(key, value),
      removeItem: async (key) => deviceStore().remove(key),
    },
    key: "react-query",
    throttleTime: 1000,
  }),
  maxAge: PERSIST_MAX_AGE_MS,
  // Bump when a persisted shape changes, so an old cache is dropped.
  buster: "030-1",
  dehydrateOptions: {
    shouldDehydrateQuery: (query: Query) => query.state.status === "success" && PERSISTED.has(String(query.queryKey[0])),
  },
};
