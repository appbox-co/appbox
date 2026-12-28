import { defineRouting } from "next-intl/routing"
import type { LocalizedRecord } from "@/lib/opendocs/types/i18n"

export const supportedLocales = [
  "ar",
  "bn",
  "cs",
  "da",
  "de",
  "el",
  "en",
  "es",
  "fi",
  "fr",
  "hi",
  "hr",
  "hu",
  "id",
  "it",
  "ja",
  "mr",
  "nl",
  "no",
  "pl",
  "pt",
  "ro",
  "ru",
  "sl",
  "sr",
  "sv",
  "te",
  "th",
  "tr",
  "uk",
  "ur",
  "zh"
] as const

export const localeNames: Record<(typeof supportedLocales)[number], string> = {
  ar: "العربية",
  bn: "বাংলা",
  cs: "Čeština",
  da: "Dansk",
  de: "Deutsch",
  el: "Ελληνικά",
  en: "English",
  es: "Español",
  fi: "Suomi",
  fr: "Français",
  hi: "हिन्दी",
  hr: "Hrvatski",
  hu: "Magyar",
  id: "Bahasa Indonesia",
  it: "Italiano",
  ja: "日本語",
  mr: "मराठी",
  nl: "Nederlands",
  no: "Norsk",
  pl: "Polski",
  pt: "Português",
  ro: "Română",
  ru: "Русский",
  sl: "Slovenščina",
  sr: "Српски",
  sv: "Svenska",
  te: "తెలుగు",
  th: "ไทย",
  tr: "Türkçe",
  uk: "Українська",
  ur: "اردو",
  zh: "中文"
} as const

export const routing = defineRouting({
  // A list of all locales that are supported
  locales: supportedLocales,

  // Used when no locale matches
  defaultLocale: "en",

  localePrefix: "as-needed",

  localeCookie: {
    maxAge: 60 * 60 * 24 * 365,
    sameSite: "lax"
  }
})

/** Which way a locale's text runs, for `dir`. */
export function localeDirection(locale: string) {
  return locale === "ar" || locale === "ur" ? "rtl" : "ltr"
}

export const dateLocales: LocalizedRecord = {
  ar: "ar",
  bn: "bn-BD",
  cs: "cs-CZ",
  da: "da-DK",
  de: "de-DE",
  el: "el-GR",
  en: "en-US",
  es: "es-ES",
  fi: "fi-FI",
  fr: "fr-FR",
  hi: "hi-IN",
  hr: "hr-HR",
  hu: "hu-HU",
  id: "id-ID",
  it: "it-IT",
  ja: "ja-JP",
  mr: "mr-IN",
  nl: "nl-NL",
  no: "nb-NO",
  pl: "pl-PL",
  pt: "pt-BR",
  ro: "ro-RO",
  ru: "ru-RU",
  sl: "sl-SI",
  sr: "sr-RS",
  sv: "sv-SE",
  te: "te-IN",
  th: "th-TH",
  tr: "tr-TR",
  uk: "uk-UA",
  ur: "ur-PK",
  zh: "zh-CN"
} as const
