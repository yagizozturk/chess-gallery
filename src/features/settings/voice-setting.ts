import { createSwitchSetting } from "@/features/settings/switch-setting";

// Character voice (Profile → Sounds, specs/031-character-voice): the Master's spoken lines on the puzzle
// screen. On by default. The game sounds switch is over it: with those off he is quiet too.
const setting = createSwitchSetting("settings.voice-enabled");

export const setVoiceEnabled = setting.set;
export const getVoiceEnabled = setting.get;
export const useVoiceEnabled = setting.use;
