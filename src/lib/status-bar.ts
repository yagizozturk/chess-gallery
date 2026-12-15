import Constants, { ExecutionEnvironment } from "expo-constants";

/**
 * Light status bar text for a Stack's screenOptions. Our own iOS build sets the status bar per screen
 * (UIViewControllerBasedStatusBarAppearance = YES), so each stack asks for light text. Expo Go has that key
 * set to NO and throws on the option; there the root's <StatusBar style="light" /> (expo-status-bar) does it.
 */
export const lightStatusBar: { statusBarStyle?: "light" } =
  Constants.executionEnvironment === ExecutionEnvironment.StoreClient ? {} : { statusBarStyle: "light" };
