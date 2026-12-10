import { createSwitchSetting } from "@/features/settings/switch-setting";

// Board sounds (Settings → Sounds).
const setting = createSwitchSetting("settings.sound-enabled");

export const setSoundEnabled = setting.set;
export const useSoundEnabled = setting.use;
