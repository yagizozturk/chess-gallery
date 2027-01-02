import { useEffect, useState, useSyncExternalStore } from "react";
import { useTranslation } from "react-i18next";

import { useToast, useToastShown } from "@/components/toast";
import type { StreakNews } from "@/features/puzzle/after-result";

// A streak whose screen was left out after the result (specs/041-result-polish) waits here until the map is
// calm, and is told there once, in a toast.

let waiting: StreakNews | null = null;
const listeners = new Set<() => void>();

function set(next: StreakNews | null) {
  waiting = next;
  listeners.forEach((listener) => listener());
}

export const setStreakNews = (news: StreakNews) => set(news);

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** The map calm this long: a modal on its way out is gone, and one about to come has said so. */
export const NEWS_SETTLE_MS = 500;
/** As long as the toast is on the screen (components/toast.tsx). */
const NEWS_MS = 3200;

/** Tells the news once `calm` (nothing over the map, nothing moving on it) and no other toast is up. True while there is some to tell, or it is being read. */
export function useStreakNews(calm: boolean): boolean {
  const { t } = useTranslation();
  const toast = useToast();
  const busy = useToastShown();
  const news = useSyncExternalStore(subscribe, () => waiting);
  const [reading, setReading] = useState(false);

  useEffect(() => {
    if (!calm || busy || !news) return;
    const timer = setTimeout(() => {
      set(null);
      setReading(true);
      toast.show({ title: t(news.kind === "day" ? "map.dayStreakNews" : "map.puzzleStreakNews", { count: news.count }), tone: "gold" });
    }, NEWS_SETTLE_MS);
    return () => clearTimeout(timer);
  }, [calm, busy, news, toast, t]);

  useEffect(() => {
    if (!reading) return;
    const timer = setTimeout(() => setReading(false), NEWS_MS);
    return () => clearTimeout(timer);
  }, [reading]);

  return news !== null || reading;
}
