import { createSwitchSetting } from "@/features/settings/switch-setting";

// Game sounds (Profile → Sounds): every sound in the game, the board's, the buttons' and the guess's.
const setting = createSwitchSetting("settings.sound-enabled");

export const setSoundEnabled = setting.set;
export const getSoundEnabled = setting.get;
export const useSoundEnabled = setting.use;
