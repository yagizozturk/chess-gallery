import { describe, expect, it, jest } from "@jest/globals";

jest.mock("@react-native-async-storage/async-storage", () =>
  require("@react-native-async-storage/async-storage/jest/async-storage-mock"),
);
jest.mock("@/lib/env", () => ({ env: { posthogKey: null, posthogHost: "https://eu.i.posthog.com" } }));

import { type AnalyticsClient, createAnalytics, identifyUser, track } from "@/lib/analytics";

// The analytics wrapper (specs/029-growth-basics): what reaches PostHog, and when nothing may.

const flush = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

/** "Share usage analytics", read from the device when `load` is called. */
function fakeConsent(initial: boolean) {
  let value = initial;
  const listeners = new Set<() => void>();
  let resolve: () => void = () => undefined;
  const loaded = new Promise<void>((done) => {
    resolve = done;
  });
  return {
    consent: {
      get: () => value,
      subscribe: (listener: () => void) => {
        listeners.add(listener);
        return () => {
          listeners.delete(listener);
        };
      },
      loaded,
    },
    load: async () => {
      resolve();
      await flush();
    },
    /** The player flips the switch. */
    set: (next: boolean) => {
      value = next;
      listeners.forEach((listener) => listener());
    },
  };
}

/** PostHog's side: every call, in order. */
function fakeClient() {
  const calls: string[] = [];
  const client: AnalyticsClient = {
    capture: (event) => calls.push(`capture:${event}`),
    identify: (id, properties) => calls.push(`identify:${id}${properties ? `:${JSON.stringify(properties)}` : ""}`),
    reset: () => calls.push("reset"),
    optIn: () => calls.push("optIn"),
    optOut: () => calls.push("optOut"),
  };
  const createClient = jest.fn(() => client);
  return { calls, createClient };
}

const SOLVED = {
  result: "solved",
  clean: true,
  duration_ms: 12_000,
  hint_count: 0,
  wrong_move_count: 0,
  coins: 40,
  first_solve: true,
  offline: false,
} as const;

describe("analytics wrapper", () => {
  it("holds calls until the choice is read, then sends them in order", async () => {
    const { calls, createClient } = fakeClient();
    const consent = fakeConsent(true);
    const analytics = createAnalytics({ createClient, consent: consent.consent });

    analytics.track("onboarding_completed", { level: "easy" });
    analytics.identify("user-1", { guest: true });
    analytics.track("puzzle_finished", SOLVED);
    expect(createClient).not.toHaveBeenCalled();

    await consent.load();
    expect(createClient).toHaveBeenCalledTimes(1);
    expect(calls).toEqual(["optIn", "capture:onboarding_completed", 'identify:user-1:{"$set":{"guest":true}}', "capture:puzzle_finished"]);
  });

  it("with usage data off sends nothing and never makes the client", async () => {
    const { calls, createClient } = fakeClient();
    const consent = fakeConsent(false);
    const analytics = createAnalytics({ createClient, consent: consent.consent });

    analytics.track("onboarding_completed", { level: "easy" });
    analytics.identify("user-1", { guest: true });
    await consent.load();
    analytics.track("puzzle_finished", SOLVED);
    analytics.track("review_prompted", {});

    expect(createClient).not.toHaveBeenCalled();
    expect(calls).toEqual([]);
  });

  it("opts out when the player turns it off, and back in when they turn it on", async () => {
    const { calls, createClient } = fakeClient();
    const consent = fakeConsent(true);
    const analytics = createAnalytics({ createClient, consent: consent.consent });
    await consent.load();
    analytics.identify("user-1", { guest: false });
    analytics.track("share_tapped", { kind: "guess", section_number: 2 });

    consent.set(false);
    analytics.track("share_tapped", { kind: "complete", section_number: 3 });
    analytics.track("review_prompted", {});
    expect(calls).toEqual(["optIn", 'identify:user-1:{"$set":{"guest":false}}', "capture:share_tapped", "optOut"]);

    calls.length = 0;
    consent.set(true);
    analytics.track("review_prompted", {});
    expect(calls).toEqual(["optIn", 'identify:user-1:{"$set":{"guest":false}}', "capture:review_prompted"]);
    expect(createClient).toHaveBeenCalledTimes(1);
  });

  it("turned on later makes the client then, and sends only what comes after", async () => {
    const { calls, createClient } = fakeClient();
    const consent = fakeConsent(false);
    const analytics = createAnalytics({ createClient, consent: consent.consent });
    await consent.load();
    analytics.identify("user-1", { guest: true });
    analytics.track("onboarding_completed", { level: "hard" });

    consent.set(true);
    analytics.track("puzzle_started", { puzzle_rating: 1500, theme: "fork", restart: false, offline: false });
    expect(calls).toEqual(["optIn", 'identify:user-1:{"$set":{"guest":true}}', "capture:puzzle_started"]);
  });

  it("keeps one person through linking, and starts a new one for another player", async () => {
    const { calls, createClient } = fakeClient();
    const consent = fakeConsent(true);
    const analytics = createAnalytics({ createClient, consent: consent.consent });
    await consent.load();

    analytics.identify("guest-1", { guest: true });
    analytics.identify("guest-1", { guest: true });
    // Linked Apple: the same id, no longer a guest.
    analytics.identify("guest-1", { guest: false });
    // Signed out: a new guest on the device.
    analytics.identify("guest-2", { guest: true });

    expect(calls).toEqual([
      "optIn",
      'identify:guest-1:{"$set":{"guest":true}}',
      'identify:guest-1:{"$set":{"guest":false}}',
      // reset() clears PostHog's opt-out too: the consent is applied again.
      "reset",
      "optIn",
      'identify:guest-2:{"$set":{"guest":true}}',
    ]);
  });

  it("a player who changed while it was off is a new person once it is on", async () => {
    const { calls, createClient } = fakeClient();
    const consent = fakeConsent(true);
    const analytics = createAnalytics({ createClient, consent: consent.consent });
    await consent.load();
    analytics.identify("user-1", { guest: false });
    consent.set(false);
    analytics.identify("user-2", { guest: true });
    calls.length = 0;

    consent.set(true);
    expect(calls).toEqual(["optIn", "reset", "optIn", 'identify:user-2:{"$set":{"guest":true}}']);
  });

  it("without a client (no key, dev build) every call is silent", async () => {
    const consent = fakeConsent(true);
    const createClient = jest.fn(() => null);
    const analytics = createAnalytics({ createClient, consent: consent.consent });
    await consent.load();
    expect(() => {
      analytics.identify("user-1", { guest: true });
      analytics.track("account_linked", { provider: "apple" });
    }).not.toThrow();
    expect(createClient).toHaveBeenCalledTimes(1);
  });

  it("the app's instance is silent without a PostHog key", async () => {
    expect(() => {
      identifyUser("user-1", { guest: true });
      track("tile_revealed", { section_number: 1, tile_index: 3, tiles_open: 4, total_tiles: 9 });
    }).not.toThrow();
    await flush();
  });
});
