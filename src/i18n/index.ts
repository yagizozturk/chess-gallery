import { getLocales } from "expo-localization";
import i18n from "i18next";
import { initReactI18next } from "react-i18next";

import { en, type Translation } from "@/i18n/en";
import { tr } from "@/i18n/tr";

export const SUPPORTED_LANGUAGES = ["en", "tr"] as const;
export type Language = (typeof SUPPORTED_LANGUAGES)[number];

// The device's first preferred language if supported, else English.
function deviceLanguage(): Language {
  const code = getLocales()[0]?.languageCode;
  return SUPPORTED_LANGUAGES.find((language) => language === code) ?? "en";
}

void i18n.use(initReactI18next).init({
  resources: { en: { translation: en }, tr: { translation: tr } },
  lng: deviceLanguage(),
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
