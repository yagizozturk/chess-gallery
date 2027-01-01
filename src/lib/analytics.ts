import type { BonusGameType, StartLevel } from "@/api/types";
import { createSwitchSetting } from "@/features/settings/switch-setting";
import { env } from "@/lib/env";

// Product analytics (specs/029-growth-basics). The one door to PostHog: screens call `track` and
// `identifyUser` from here, never PostHog itself. Nothing is sent without a key, from a dev build, or
// while the player has "Share usage analytics" off (Profile → Privacy). The person is the Supabase user id:
// a guest who links Apple/Google keeps it, so they stay one person. No email, name or username is sent.
// Offline, PostHog keeps the events in its own stored queue (stamped when they happen) and sends them
// when the connection is back (specs/030-offline-play).

/** Every event and its properties. */
export type AnalyticsEvents = {
  onboarding_completed: { level: StartLevel };
  /** The player's first puzzle (specs/037-first-open): it is on the board, solved, given up. */
  first_puzzle_started: { level: StartLevel };
  first_puzzle_solved: { level: StartLevel };
  first_puzzle_quit: { level: StartLevel };
  /**
   * "Learn the Basics" (specs/038-learn-the-basics): the first lesson opened, a lesson done for the first time,
   * given up with "I already know this" (lesson: the one they were at), all 24 done. Each once per player.
   */
  basics_started: Record<string, never>;
  basics_lesson_completed: { lesson: string; wrong: number; duration_ms: number };
  basics_skipped: { lesson: string };
  basics_completed: Record<string, never>;
  /** restart: the idle attempt expired and the same puzzle started over on a new one. offline: from the pack (specs/030). */
  puzzle_started: { puzzle_rating: number; theme: string | null; restart: boolean; offline: boolean };
  /** first_solve: this solve completed the step (a replay does not). coins: every coin the save paid (what a puzzle takes is brush_lost). */
  puzzle_finished: {
    result: "solved" | "abandoned";
    clean: boolean;
    duration_ms: number;
    hint_count: number;
    wrong_move_count: number;
    coins: number;
    first_solve: boolean;
    /** Played from the offline pack: coins are not known until the sync (0 here). */
    offline: boolean;
  };
  /** level: 1 to 21 the tiers of the seven titles, then one more per star (specs/035-title-bar). */
  title_level_up: { level: number };
  /** Brushes a puzzle took (a wrong move, or given up), and the level they were taken at (0: not known). Offline ones come with the sync. */
  brush_lost: { amount: number; level: number };
  /** section_number: the section's place on the map, from 1. tiles_open: with this one. */
  tile_revealed: { section_number: number; tile_index: number; tiles_open: number; total_tiles: number };
  guess_made: { section_number: number; correct: boolean; tiles_open: number; total_tiles: number };
  /** method: every step solved, or the painting named. A section is completed once. */
  section_completed: { section_number: number; method: "solve" | "guess"; tiles_open: number; total_tiles: number };
  account_linked: { provider: "apple" | "google" };
  share_tapped: { kind: "guess" | "complete"; section_number: number };
  review_prompted: Record<string, never>;
  /** Bonus games (specs/036-bonus-games). paid: this win brought brushes. */
  bonus_spun: { game: BonusGameType };
  bonus_started: { game: BonusGameType };
  bonus_finished: { game: BonusGameType; won: boolean; paid: boolean };
};

export type AnalyticsEvent = keyof AnalyticsEvents;

/** Person properties: the only one is whether the player is still a guest. */
export type AnalyticsPerson = { guest: boolean };

/** What the wrapper needs from PostHog (a fake in the tests). */
export type AnalyticsClient = {
  capture(event: string, properties?: Record<string, string | number | boolean | null>): void;
  identify(distinctId: string, properties?: Record<string, unknown>): void;
  reset(): void;
  optIn(): unknown;
  optOut(): unknown;
};

/** The player's consent: "Share usage analytics", read from the device. */
export type AnalyticsConsent = {
  get(): boolean;
  subscribe(listener: () => void): () => void;
  /** Settles once the stored choice has been read: until then nothing is sent. */
  loaded: Promise<void>;
};

export type Analytics = {
  track<E extends AnalyticsEvent>(event: E, properties: AnalyticsEvents[E]): void;
  /** The signed-in player (null: nobody yet). Another id than before starts a new person. */
  identify(userId: string | null, person?: AnalyticsPerson): void;
};

/** Calls made before the consent is known, kept in order; older ones go first if it never loads. */
const MAX_WAITING = 100;

type Waiting = { kind: "track"; event: string; properties: Record<string, string | number | boolean | null> } | { kind: "identify" };

/**
 * The wrapper's rules, apart from PostHog so they can be tested. `createClient` returns null when there
 * is no analytics (no key, dev build); it is called at most once, and only with consent.
 */
export function createAnalytics({ createClient, consent }: { createClient: () => AnalyticsClient | null; consent: AnalyticsConsent }): Analytics {
  let ready = false;
  let client: AnalyticsClient | null = null;
  let clientMade = false;
  let waiting: Waiting[] = [];
  /** The player now, and the one the client knows (so a repeat does not send another identify). */
  let user: { id: string; person?: AnalyticsPerson } | null = null;
  let identified: string | null = null;
  /** The id PostHog was last identified with: a different one means another player (reset first). */
  let lastId: string | null = null;

  const enabled = () => ready && consent.get();

  /** The client, made on first need with consent. */
  const live = (): AnalyticsClient | null => {
    if (!enabled()) return null;
    if (!clientMade) {
      clientMade = true;
      try {
        client = createClient();
      } catch {
        client = null;
      }
      // An opt-out stored by PostHog itself from an earlier session must not outlive the switch.
      client?.optIn();
    }
    return client;
  };

  const sendIdentity = () => {
    const target = live();
    if (!target || !user) return;
    const key = `${user.id}|${JSON.stringify(user.person ?? {})}`;
    if (key === identified) return;
    if (lastId && lastId !== user.id) {
      // Another player on this device: a new person. reset() also clears PostHog's opt-out flag, so
      // the consent (on, or we would not be here) is applied again.
      target.reset();
      target.optIn();
    }
    target.identify(user.id, user.person ? { $set: user.person } : undefined);
    identified = key;
    lastId = user.id;
  };

  const capture = (event: string, properties: Record<string, string | number | boolean | null>) => {
    const target = live();
    if (target) target.capture(event, properties);
  };

  consent.subscribe(() => {
    if (!ready) return;
    if (consent.get()) {
      // A client made now opts in as it is made.
      if (clientMade) client?.optIn();
      else live();
      identified = null;
      sendIdentity();
    } else if (client) {
      client.optOut();
    }
  });

  void consent.loaded.then(() => {
    ready = true;
    const replay = waiting;
    waiting = [];
    if (!consent.get()) return;
    for (const call of replay) {
      if (call.kind === "identify") sendIdentity();
      else capture(call.event, call.properties);
    }
  });

  return {
    track(event, properties) {
      const props = properties as Record<string, string | number | boolean | null>;
      if (!ready) {
        if (waiting.length >= MAX_WAITING) waiting.shift();
        waiting.push({ kind: "track", event, properties: props });
        return;
      }
      capture(event, props);
    },
    identify(userId, person) {
      user = userId ? { id: userId, person } : null;
      if (!user) return;
      if (!ready) {
        if (!waiting.some((call) => call.kind === "identify")) waiting.push({ kind: "identify" });
        return;
      }
      sendIdentity();
    },
  };
}

// ---------------------------------------------------------------------------------------------------
// The app's instance.

/** "Share usage analytics" (Profile → Privacy): on until the player turns it off. */
const consentSetting = createSwitchSetting("settings.analytics-enabled", true);

export const setAnalyticsEnabled = consentSetting.set;
export const useAnalyticsEnabled = consentSetting.use;

function createPostHogClient(): AnalyticsClient | null {
  if (!env.posthogKey || __DEV__) return null;
  // Loaded only when it is used: no key, no PostHog.
  const { PostHog } = require("posthog-react-native") as typeof import("posthog-react-native");
  return new PostHog(env.posthogKey, {
    host: env.posthogHost,
    // Opened / installed / updated: daily actives and retention.
    captureAppLifecycleEvents: true,
    personProfiles: "identified_only",
    enableSessionReplay: false,
    // No feature flags in the app: no request for them.
    preloadFeatureFlags: false,
  });
}

let instance: Analytics | null = null;

function analytics(): Analytics {
  instance ??= createAnalytics({ createClient: createPostHogClient, consent: consentSetting });
  return instance;
}

/** Sends one event (if analytics is on). */
export function track<E extends AnalyticsEvent>(event: E, properties: AnalyticsEvents[E]): void {
  analytics().track(event, properties);
}

/** The signed-in Supabase user, from AuthProvider. */
export function identifyUser(userId: string | null, person?: AnalyticsPerson): void {
  analytics().identify(userId, person);
}
