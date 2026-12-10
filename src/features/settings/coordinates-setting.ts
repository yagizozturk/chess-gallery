import { createSwitchSetting } from "@/features/settings/switch-setting";

// Square names (a–h, 1–8) on the edge of the board (Settings → Board).
const setting = createSwitchSetting("settings.coordinates-shown");

export const setCoordinatesShown = setting.set;
export const useCoordinatesShown = setting.use;
