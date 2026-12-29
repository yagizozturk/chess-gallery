import { describe, expect, it } from "@jest/globals";

import app from "../../../app.json";
import i18n, { currentLanguage } from "@/i18n";

describe("language", () => {
  it("is English only, whatever the phone's language", () => {
    expect(currentLanguage()).toBe("en");
    expect(Object.keys(i18n.services.resourceStore.data)).toEqual(["en"]);
    const localization = app.expo.plugins.find((plugin) => Array.isArray(plugin) && plugin[0] === "expo-localization") as unknown[];
    expect(localization[1]).toEqual({ supportedLocales: { ios: ["en"], android: ["en"] } });
  });
});
