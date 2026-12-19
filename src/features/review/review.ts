import AsyncStorage from "@react-native-async-storage/async-storage";
import * as StoreReview from "expo-store-review";
import { useEffect, useSyncExternalStore } from "react";
import { AppState } from "react-native";

import { localDay, parseActiveDays, parseTime, reviewDue, withActiveDay } from "@/features/review/review-rules";
import { track } from "@/lib/analytics";

// The App Store review prompt (specs/029-growth-basics). A won painting (a right guess, a section's
// last step) asks for it once its viewer closes; the map asks StoreKit when nothing is over it
// (useReviewPrompt), if review-rules.ts allows. The last prompt and the active days stay on the device.

const LAST_ASKED_KEY = "review.last-asked-at";
const ACTIVE_DAYS_KEY = "review.active-days";

// --- The request: set by a won painting, taken by the map.
let requested = false;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((listener) => listener());

/** A good moment just passed: the map may ask once it is calm. */
export function requestReview(): void {
  requested = true;
  emit();
}

/** Not this time (another prompt took the moment). */
export function dropReviewRequest(): void {
  if (!requested) return;
  requested = false;
  emit();
}

/** Takes the request (once). */
export function takeReviewRequest(): boolean {
  if (!requested) return false;
  requested = false;
  emit();
  return true;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useReviewRequested(): boolean {
  return useSyncExternalStore(subscribe, () => requested);
}

// --- Setbacks: never ask right after one. Kept for this run of the app only.
let lastSetbackAt: number | null = null;

/** A wrong guess, a given-up puzzle, an error screen. */
export function noteSetback(): void {
  lastSetbackAt = Date.now();
}

// --- Active days.
async function recordActiveDay(): Promise<void> {
  const stored = await AsyncStorage.getItem(ACTIVE_DAYS_KEY);
  const days = parseActiveDays(stored);
  const next = withActiveDay(days, localDay(new Date()));
  if (next.length !== days.length) await AsyncStorage.setItem(ACTIVE_DAYS_KEY, JSON.stringify(next));
}

/** Counts today as a day the app was used: at launch and whenever it comes back to the foreground. */
export function useActiveDays(): void {
  useEffect(() => {
    const record = () => void recordActiveDay().catch(() => undefined);
    record();
    const subscription = AppState.addEventListener("change", (next) => {
      if (next === "active") record();
    });
    return () => subscription.remove();
  }, []);
}

/**
 * Shows StoreKit's review prompt if every condition holds; true if it was asked for. Recorded before
 * asking: once asked, not again for 90 days even if StoreKit chose not to show it.
 */
export async function askForReviewIfDue(completedSections: number): Promise<boolean> {
  const [lastAsked, days] = await Promise.all([AsyncStorage.getItem(LAST_ASKED_KEY), AsyncStorage.getItem(ACTIVE_DAYS_KEY)]);
  const now = Date.now();
  const due = reviewDue({
    now,
    lastAskedAt: parseTime(lastAsked),
    completedSections,
    activeDays: parseActiveDays(days).length,
    lastSetbackAt,
  });
  if (!due) return false;
  if (!(await StoreReview.isAvailableAsync()) || !(await StoreReview.hasAction())) return false;
  await AsyncStorage.setItem(LAST_ASKED_KEY, String(now));
  track("review_prompted", {});
  await StoreReview.requestReview();
  return true;
}

/** After the won painting's viewer and the toast: long enough for the guest's save reminder to go first. */
const SETTLE_MS = 1500;

/**
 * The map: once it is calm (nothing over it) with a request waiting, asks for a review. The guest's
 * "save your collection" opens sooner and drops the request (FR-011).
 */
export function useReviewPrompt(calm: boolean, completedSections: number): void {
  const wanted = useReviewRequested();
  useEffect(() => {
    if (!calm || !wanted) return;
    const timer = setTimeout(() => {
      if (takeReviewRequest()) void askForReviewIfDue(completedSections).catch(() => undefined);
    }, SETTLE_MS);
    return () => clearTimeout(timer);
  }, [calm, wanted, completedSections]);
}
