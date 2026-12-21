import type { AnimationObject } from "lottie-react-native";
import { useEffect, useState } from "react";

import { deviceStore } from "@/lib/kv-store";
import { isOnline } from "@/lib/network";

// Lottie files (decorations, gates, figures) kept on the device (specs/030-offline-play): lottie-react-native
// fetches a URI every time and caches nothing on disk, so the map would lose them offline. A file is
// stored as its JSON text under its public URL (paths carry no token, so the URL is stable).

const PREFIX = "lottie.";
/** Parsed files, so a map of many decorations parses each once. */
const parsed = new Map<string, AnimationObject>();
const loading = new Map<string, Promise<void>>();

export function cachedLottie(uri: string): AnimationObject | null {
  const hit = parsed.get(uri);
  if (hit) return hit;
  const text = deviceStore().getString(PREFIX + uri);
  if (!text) return null;
  try {
    const json = JSON.parse(text) as AnimationObject;
    parsed.set(uri, json);
    return json;
  } catch {
    deviceStore().remove(PREFIX + uri);
    return null;
  }
}

/** Downloads a Lottie file to the device (once; a failure is tried again next time). */
export function cacheLottie(uri: string): Promise<void> {
  if (cachedLottie(uri)) return Promise.resolve();
  const running = loading.get(uri);
  if (running) return running;
  const task = (async () => {
    try {
      const response = await fetch(uri);
      if (!response.ok) return;
      const text = await response.text();
      const json = JSON.parse(text) as AnimationObject;
      deviceStore().set(PREFIX + uri, text);
      parsed.set(uri, json);
    } catch {
      // Offline or not a Lottie file: the map plays it from the URI while it can.
    } finally {
      loading.delete(uri);
    }
  })();
  loading.set(uri, task);
  return task;
}

/**
 * The file from the device when it is there, else its URI, and it is stored for next time (the playing
 * view is not switched over: that would restart it).
 */
export function useLottieSource(uri: string): AnimationObject | { uri: string } {
  const [json, setJson] = useState(() => cachedLottie(uri));
  useEffect(() => {
    const hit = cachedLottie(uri);
    setJson(hit);
    if (!hit && isOnline()) void cacheLottie(uri);
  }, [uri]);
  return json ?? { uri };
}
