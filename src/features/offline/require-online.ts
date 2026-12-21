import type { TFunction } from "i18next";

import type { useToast } from "@/components/toast";
import { isOnline } from "@/lib/network";

/**
 * What only works online (specs/030-offline-play: the guess, sharing, the account, the leaderboard):
 * true when connected, else a gentle "Internet needed" and false.
 */
export function requireOnline(toast: ReturnType<typeof useToast>, t: TFunction): boolean {
  if (isOnline()) return true;
  toast.show({
    title: t("offline.needed"),
    message: t("offline.neededMessage"),
    tone: "info",
  });
  return false;
}
