import i18n from "i18next";
import { initReactI18next } from "react-i18next";

import { en, type Translation } from "@/i18n/en";

// English only for now, whatever the phone's language. tr.ts is kept, and kept complete (its type and the
// tests check it), but is not loaded. To bring Turkish back: "tr" here and in `resources` below, the
// device's language (expo-localization's getLocales) for `lng`, and "tr" in app.json's supportedLocales.
export const SUPPORTED_LANGUAGES = ["en"] as const;
export type Language = (typeof SUPPORTED_LANGUAGES)[number];

void i18n.use(initReactI18next).init({
  resources: { en: { translation: en } },
  lng: "en",
  fallbackLng: "en",
  interpolation: { escapeValue: false }, // React escapes already
  returnNull: false,
});

declare module "i18next" {
  interface CustomTypeOptions {
    resources: { translation: Translation };
  }
}

export function currentLanguage(): Language {
  return SUPPORTED_LANGUAGES.find((language) => language === i18n.language) ?? "en";
}

export default i18n;
