import NetInfo, { type NetInfoState } from "@react-native-community/netinfo";
import { onlineManager } from "@tanstack/react-query";
import { useSyncExternalStore } from "react";

// The connection (specs/030-offline-play): NetInfo drives React Query's onlineManager, so queries and
// mutations wait while offline and go on when the connection comes back. The rest of the app reads it
// from here.

/** Connected, and the internet not known to be unreachable (captive portal, no route). */
export function stateIsOnline(state: Pick<NetInfoState, "isConnected" | "isInternetReachable">): boolean {
  return state.isConnected === true && state.isInternetReachable !== false;
}

let wired = false;

/** Hooks NetInfo to onlineManager, once (the root layout). */
export function watchNetwork(): void {
  if (wired) return;
  wired = true;
  onlineManager.setEventListener((setOnline) => NetInfo.addEventListener((state) => setOnline(stateIsOnline(state))));
}

export function isOnline(): boolean {
  return onlineManager.isOnline();
}

/** Asks NetInfo now (the cached state can lag right after launch). */
export async function checkOnline(): Promise<boolean> {
  try {
    return stateIsOnline(await NetInfo.fetch());
  } catch {
    return isOnline();
  }
}

/** "Try again" with no connection: NetInfo looks again (its listeners hear the answer, so what waits goes on). */
export async function recheckOnline(): Promise<boolean> {
  try {
    return stateIsOnline(await NetInfo.refresh());
  } catch {
    return isOnline();
  }
}

/** Calls `listener` whenever the app goes online or offline. */
export function subscribeOnline(listener: (online: boolean) => void): () => void {
  return onlineManager.subscribe(listener);
}

export function useOnline(): boolean {
  return useSyncExternalStore(
    (listener) => onlineManager.subscribe(listener),
    () => onlineManager.isOnline(),
  );
}
