import { createSwitchSetting } from "@/features/settings/switch-setting";

// Game sounds (Settings → Sounds): the board's and the buttons'.
const setting = createSwitchSetting("settings.sound-enabled");

export const setSoundEnabled = setting.set;
export const getSoundEnabled = setting.get;
export const useSoundEnabled = setting.use;
