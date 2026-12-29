import type { TFunction } from "i18next";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Alert } from "react-native";

import { useProfile } from "@/api/profile";
import { retryAlert } from "@/components/retry-alert";
import { useToast } from "@/components/toast";
import { requireOnline } from "@/features/offline/require-online";
import { connectAccount, switchAccount } from "@/features/auth/account";
import { type SwitchPrompt, switchPrompt } from "@/features/auth/account-rules";
import { useAuth } from "@/features/auth/auth-provider";
import { type AccountProvider, PROVIDER_NAMES } from "@/features/auth/credentials";
import { track } from "@/lib/analytics";

type Options = {
  /** Instead of the "saved" toast. */
  onLinked?: (provider: AccountProvider) => void;
  /** Instead of the "switched" toast. */
  onSwitched?: (provider: AccountProvider) => void;
};

/**
 * Apple/Google for the player on this device (specs/027): links the identity to them, and when it
 * already belongs to another player asks before switching to that account. Accounts never merge.
 */
export function useConnectAccount({ onLinked, onSwitched }: Options = {}) {
  const { t } = useTranslation();
  const toast = useToast();
  const auth = useAuth();
  const user = auth.status === "signed-in" ? auth.session.user : null;
  const profile = useProfile(user?.id ?? null).data;
  const [busy, setBusy] = useState<AccountProvider | null>(null);

  const connect = async (provider: AccountProvider) => {
    if (busy || !user || !requireOnline(toast, t)) return;
    const name = PROVIDER_NAMES[provider];
    setBusy(provider);
    try {
      const outcome = await connectAccount(provider);
      switch (outcome.kind) {
        case "cancelled":
          return;
        case "error":
          retryAlert(t, t("account.connectFailed", { provider: name }), () => void connect(provider));
          return;
        case "linked":
          track("account_linked", { provider });
          if (onLinked) onLinked(provider);
          else toast.show({ title: t("account.savedTitle"), message: t("account.savedBody", { provider: name }), tone: "success" });
          return;
        case "taken": {
          const prompt = switchPrompt(!!user.is_anonymous, profile?.start_level != null);
          if (prompt !== "quiet" && !(await confirmSwitch(t, prompt, name))) return;
          const result = await switchAccount(outcome.credential);
          if (!result.ok) retryAlert(t, t("account.switchFailed"), () => void connect(provider));
          else if (onSwitched) onSwitched(provider);
          else toast.show({ title: t("account.switchedTitle"), message: t("account.switchedBody", { provider: name }), tone: "success" });
        }
      }
    } finally {
      setBusy(null);
    }
  };

  return { connect, busy };
}

/** "This account is someone else's": switch to it or stay. A guest is told their progress goes. */
function confirmSwitch(t: TFunction, prompt: Exclude<SwitchPrompt, "quiet">, provider: string): Promise<boolean> {
  return new Promise((resolve) => {
    Alert.alert(
      t("account.takenTitle"),
      t(prompt === "guest" ? "account.takenGuest" : "account.takenAccount", { provider }),
      [
        { text: t("common.cancel"), style: "cancel", onPress: () => resolve(false) },
        { text: t("account.switch"), style: prompt === "guest" ? "destructive" : "default", onPress: () => resolve(true) },
      ],
      { cancelable: true, onDismiss: () => resolve(false) },
    );
  });
}
