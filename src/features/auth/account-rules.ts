// The account flows' decisions, without React Native or Supabase so they can be tested (specs/027).

/**
 * Errors Supabase gives when the Apple/Google identity (or its email) already belongs to another
 * player: linking it here would merge two accounts, which we never do silently.
 */
const TAKEN_CODES = new Set(["identity_already_exists", "email_exists", "user_already_exists"]);

export function isIdentityTaken(error: { code?: string; message?: string } | null | undefined): boolean {
  if (!error) return false;
  if (error.code && TAKEN_CODES.has(error.code)) return true;
  // Older servers send no code: match their messages.
  return /already (been )?(linked|registered)|identity is already/i.test(error.message ?? "");
}

/**
 * What to ask when the identity is taken, before switching to that account:
 *   quiet  a guest who has not finished onboarding: nothing to lose, switch without asking
 *   guest  a guest with progress: it will be deleted, warn
 *   account  a saved account: it stays, ask without a warning
 */
export type SwitchPrompt = "quiet" | "guest" | "account";

export function switchPrompt(isAnonymous: boolean, onboarded: boolean): SwitchPrompt {
  if (!isAnonymous) return "account";
  return onboarded ? "guest" : "quiet";
}

/** Completed paintings at which a guest is asked to save the account, once each. */
export const SAVE_REMINDER_MILESTONES = [1, 3, 10] as const;

/**
 * The milestone to remind at, or null: the highest one reached that is above the last one shown.
 * A player who jumps past several (or had them before this shipped) is reminded once.
 */
export function dueSaveReminder(completedPaintings: number, lastShown: number): number | null {
  let due: number | null = null;
  for (const milestone of SAVE_REMINDER_MILESTONES) {
    if (completedPaintings >= milestone && milestone > lastShown) due = milestone;
  }
  return due;
}

type Identity = { provider: string; identity_data?: Record<string, unknown> | null };

/** The sign-in methods a user has, in a fixed order (anonymous users have none). */
export function linkedProviders(identities: Identity[] | null | undefined): ("apple" | "google")[] {
  const providers = new Set((identities ?? []).map((identity) => identity.provider));
  return (["apple", "google"] as const).filter((provider) => providers.has(provider));
}

/** The email an identity signed in with, worth showing next to it: not Apple's private relay address. */
export function providerEmail(identities: Identity[] | null | undefined, provider: "apple" | "google"): string | null {
  const email = (identities ?? []).find((identity) => identity.provider === provider)?.identity_data?.email;
  if (typeof email !== "string" || !email || /@privaterelay\.appleid\.com$/i.test(email)) return null;
  return email;
}
