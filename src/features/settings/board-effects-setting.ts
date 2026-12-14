import { AccessibilityInfo } from "react-native";

import { createSwitchSetting, type SwitchDefault } from "@/features/settings/switch-setting";

// Board effects (specs/019-board-effects, FR-016; Settings → Effects): trails, sparks, the camera and the
// celebrations. Until the player sets the switch it is on, unless the system asks for reduced motion.

function systemMotionAllowed(): SwitchDefault {
  let reduced = false;
  const listeners = new Set<() => void>();
  const apply = (next: boolean) => {
    if (next === reduced) return;
    reduced = next;
    listeners.forEach((listener) => listener());
  };
  AccessibilityInfo.isReduceMotionEnabled()
    .then(apply)
    .catch(() => undefined);
  AccessibilityInfo.addEventListener("reduceMotionChanged", apply);
  return {
    get: () => !reduced,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}

const setting = createSwitchSetting("settings.board-effects", systemMotionAllowed());

export const setBoardEffects = setting.set;
export const useBoardEffects = setting.use;
