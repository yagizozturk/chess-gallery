import { useCallback } from "react";
import { useTranslation } from "react-i18next";
import { Alert } from "react-native";

import { nextLesson } from "@/features/basics/basics-state";
import { basicsStore } from "@/features/basics/store";
import { useUserId } from "@/features/basics/use-basics";
import { track } from "@/lib/analytics";

/** "I already know this": asks first, then the lessons leave the map and the first section opens. */
export function useSkipBasics(): () => void {
  const { t } = useTranslation();
  const userId = useUserId();
  return useCallback(() => {
    const skip = () => {
      const lesson = userId ? nextLesson(basicsStore().get(userId)?.done ?? []) : null;
      if (!userId || !lesson) return;
      basicsStore().skip(userId);
      track("basics_skipped", { lesson: lesson.id });
    };
    Alert.alert(t("basics.skip.title"), t("basics.skip.message"), [
      { text: t("basics.skip.cancel"), style: "cancel" },
      { text: t("basics.skip.confirm"), onPress: skip },
    ]);
  }, [t, userId]);
}
