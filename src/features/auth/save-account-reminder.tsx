import AsyncStorage from "@react-native-async-storage/async-storage";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";

import { useToast } from "@/components/toast";
import { dueSaveReminder } from "@/features/auth/account-rules";
import { useAnyProvider } from "@/features/auth/account-buttons";
import { AccountSheet } from "@/features/auth/account-sheet";
import { useAuth } from "@/features/auth/auth-provider";
import { PROVIDER_NAMES } from "@/features/auth/credentials";

/** Per user: the last milestone (completed paintings) the guest was reminded at. */
const STORAGE_PREFIX = "saveAccountReminder:";
/** Wait this long once the map is calm: on iOS a modal cannot open while another (the viewer) is leaving. */
const SETTLE_MS = 700;

type SaveAccountReminderProps = {
  /** The map is on screen with nothing over it (no viewer, guess, popup, pending reveal). */
  ready: boolean;
  /** Sections the player has completed. */
  completedPaintings: number;
  /** It opens: nothing else may ask for the player's attention now (the review prompt). */
  onShow?: () => void;
  /** It is about to open, or open (true): nothing else may come over the map. */
  onBusy?: (busy: boolean) => void;
};

/**
 * "Save your collection": a guest who completes their 1st, 3rd and 10th painting is asked once each to
 * save the account with Apple or Google (specs/027). Nothing for a saved account.
 */
export function SaveAccountReminder({ ready, completedPaintings, onShow, onBusy }: SaveAccountReminderProps) {
  const { t } = useTranslation();
  const toast = useToast();
  const auth = useAuth();
  const user = auth.status === "signed-in" ? auth.session.user : null;
  const guestId = user?.is_anonymous ? user.id : null;
  const anyProvider = useAnyProvider();
  /** null until read from the device. */
  const [lastShown, setLastShown] = useState<number | null>(null);
  const [sheet, setSheet] = useState({ visible: false, milestone: 1 });

  useEffect(() => {
    setLastShown(null);
    if (!guestId) return;
    let live = true;
    void AsyncStorage.getItem(STORAGE_PREFIX + guestId).then((value) => {
      if (live) setLastShown(Number(value) || 0);
    });
    return () => {
      live = false;
    };
  }, [guestId]);

  const due = guestId && anyProvider && lastShown !== null ? dueSaveReminder(completedPaintings, lastShown) : null;

  useEffect(() => {
    if (!ready || due === null || !guestId || sheet.visible) return;
    const timer = setTimeout(() => {
      // Counted as shown as soon as it opens: closing the app does not bring it back.
      setLastShown(due);
      void AsyncStorage.setItem(STORAGE_PREFIX + guestId, String(due));
      setSheet({ visible: true, milestone: due });
      onShow?.();
    }, SETTLE_MS);
    return () => clearTimeout(timer);
  }, [ready, due, guestId, sheet.visible, onShow]);

  const busy = sheet.visible || (ready && due !== null);
  useEffect(() => onBusy?.(busy), [busy, onBusy]);

  const close = () => setSheet((current) => ({ ...current, visible: false }));

  return (
    <AccountSheet
      visible={sheet.visible}
      title={t("account.reminderTitle")}
      message={t("account.reminderBody", { count: sheet.milestone })}
      dismissLabel={t("account.notNow")}
      onClose={close}
      onLinked={(provider) => {
        close();
        toast.show({ title: t("account.savedTitle"), message: t("account.savedBody", { provider: PROVIDER_NAMES[provider] }), tone: "success" });
      }}
      onSwitched={(provider) => {
        close();
        toast.show({ title: t("account.switchedTitle"), message: t("account.switchedBody", { provider: PROVIDER_NAMES[provider] }), tone: "success" });
      }}
    />
  );
}
