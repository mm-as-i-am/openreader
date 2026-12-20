import { Platform } from 'react-native';
import * as Localization from 'expo-localization';

export type SpeechLang = string;

/** 30 most widely spoken languages (Ethnologue 2025 total speakers), as ISO 639-1. */
export const POPULAR_TTS_LANGUAGES = [
  'en',
  'zh',
  'hi',
  'es',
  'ar',
  'fr',
  'bn',
  'pt',
  'ru',
  'id',
  'ur',
  'de',
  'ja',
  'mr',
  'vi',
  'te',
  'ha',
  'tr',
  'pa',
  'sw',
  'tl',
  'ta',
  'fa',
  'ko',
  'th',
  'jv',
  'it',
  'gu',
  'am',
  'kn',
] as const;

/** National and official languages of European countries not already in the popular list. */
export const EUROPEAN_TTS_LANGUAGES = [
  'az',
  'be',
  'bg',
  'bs',
  'ca',
  'cs',
  'da',
  'el',
  'et',
  'fi',
  'ga',
  'hr',
  'hu',
  'hy',
  'is',
  'ka',
  'lb',
  'lt',
  'lv',
  'mk',
  'mt',
  'nb',
  'nl',
  'pl',
  'rm',
  'ro',
  'sk',
  'sl',
  'sq',
  'sr',
  'sv',
  'uk',
] as const;

const TTS_DROPDOWN_LANGUAGES = [
  ...POPULAR_TTS_LANGUAGES,
  ...EUROPEAN_TTS_LANGUAGES,
] as const;

const NORWEGIAN_LANGS = new Set(['no', 'nb', 'nn']);

const DEFAULT_SPEECH_TAGS: Record<string, string> = {
  en: 'en-US',
  zh: 'zh-CN',
  hi: 'hi-IN',
  es: 'es-ES',
  ar: 'ar-SA',
  fr: 'fr-FR',
  bn: 'bn-BD',
  pt: 'pt-BR',
  ru: 'ru-RU',
  id: 'id-ID',
  ur: 'ur-PK',
  de: 'de-DE',
  ja: 'ja-JP',
  mr: 'mr-IN',
  vi: 'vi-VN',
  te: 'te-IN',
  ha: 'ha-NG',
  tr: 'tr-TR',
  pa: 'pa-IN',
  sw: 'sw-KE',
  tl: 'tl-PH',
  ta: 'ta-IN',
  fa: 'fa-IR',
  ko: 'ko-KR',
  th: 'th-TH',
  jv: 'jv-ID',
  it: 'it-IT',
  gu: 'gu-IN',
  am: 'am-ET',
  kn: 'kn-IN',
  az: 'az-AZ',
  be: 'be-BY',
  bg: 'bg-BG',
  bs: 'bs-BA',
  ca: 'ca-ES',
  cs: 'cs-CZ',
  da: 'da-DK',
  el: 'el-GR',
  et: 'et-EE',
  fi: 'fi-FI',
  ga: 'ga-IE',
  hr: 'hr-HR',
  hu: 'hu-HU',
  hy: 'hy-AM',
  is: 'is-IS',
  ka: 'ka-GE',
  lb: 'lb-LU',
  lt: 'lt-LT',
  lv: 'lv-LV',
  mk: 'mk-MK',
  mt: 'mt-MT',
  nb: 'nb-NO',
  no: 'nb-NO',
  nn: 'nn-NO',
  nl: 'nl-NL',
  pl: 'pl-PL',
  rm: 'rm-CH',
  ro: 'ro-RO',
  sk: 'sk-SK',
  sl: 'sl-SI',
  sq: 'sq-AL',
  sr: 'sr-RS',
  sv: 'sv-SE',
  uk: 'uk-UA',
};

function canonicalSpeechLang(code: string | null | undefined): string {
  const normalized = normalizeSpeechLang(code);
  if (NORWEGIAN_LANGS.has(normalized)) return 'nb';
  return normalized;
}

function speechLangsMatch(
  left: string | null | undefined,
  right: string | null | undefined
): boolean {
  const a = canonicalSpeechLang(left);
  const b = canonicalSpeechLang(right);
  return Boolean(a) && a === b;
}

const GERMAN_STOPWORDS = [
  'der',
  'die',
  'das',
  'und',
  'nicht',
  'ist',
  'ein',
  'eine',
  'mit',
  'auf',
  'für',
  'von',
  'den',
  'dem',
  'des',
  'sich',
  'auch',
  'als',
  'nach',
  'bei',
];

const ENGLISH_STOPWORDS = [
  'the',
  'and',
  'of',
  'to',
  'in',
  'is',
  'for',
  'that',
  'with',
  'on',
  'as',
  'was',
  'are',
  'this',
  'from',
  'by',
  'be',
  'or',
];

export function normalizeSpeechLang(code: string | null | undefined): string {
  const raw = (code ?? '').trim().toLowerCase();
  if (!raw) return '';
  return raw.split(/[-_]/)[0] ?? '';
}

function fallbackLanguage(appLocale?: string): string {
  const device = normalizeSpeechLang(Localization.getLocales()[0]?.languageCode);
  if (device) return device;
  const app = normalizeSpeechLang(appLocale);
  if (app) return app;
  return 'en';
}

function countWords(text: string, words: string[]): number {
  let score = 0;
  for (const word of words) {
    const re = new RegExp(`\\b${word}\\b`, 'gi');
    const matches = text.match(re);
    if (matches) score += matches.length;
  }
  return score;
}

/** Guess German vs English from article text. */
export function detectArticleLanguage(
  text: string,
  appLocale?: string
): string {
  const sample = text.trim();
  if (sample.length < 24) return fallbackLanguage(appLocale);

  const umlauts = (sample.match(/[äöüÄÖÜß]/g) ?? []).length;
  const de = countWords(sample, GERMAN_STOPWORDS) + umlauts * 2;
  const en = countWords(sample, ENGLISH_STOPWORDS);

  if (de === en) return fallbackLanguage(appLocale);
  return de > en ? 'de' : 'en';
}

/** Android expo-speech only accepts ISO language codes (`de`), not `de-DE`. */
export function speechLanguageTag(lang: string): string {
  const code = canonicalSpeechLang(lang) || 'en';
  if (Platform.OS === 'android') return code;
  const locale = Localization.getLocales()[0];
  if (speechLangsMatch(locale?.languageCode, code) && locale?.regionCode) {
    return `${code}-${locale.regionCode.toUpperCase()}`;
  }
  return DEFAULT_SPEECH_TAGS[code] ?? code;
}

export function pickSpeechVoice(
  voices: { identifier: string; language?: string | null }[],
  lang: string
): string | undefined {
  const prefix = canonicalSpeechLang(lang);
  if (!prefix) return undefined;
  return voices.find((v) => speechLangsMatch(v.language, prefix))?.identifier;
}

export function availableSpeechLanguages(
  voices: { language?: string | null }[]
): string[] {
  const codes = new Set<string>();
  for (const voice of voices) {
    const code = normalizeSpeechLang(voice.language);
    if (code) codes.add(code);
  }
  return [...codes].sort();
}

export function isSpeechLanguageAvailable(
  lang: string,
  available: string[]
): boolean {
  const code = canonicalSpeechLang(lang);
  return Boolean(code) && available.some((item) => speechLangsMatch(item, code));
}

export function speechLanguageLabel(lang: string, uiLocale: string): string {
  const code = normalizeSpeechLang(lang);
  if (!code) return lang;
  try {
    const names = new Intl.DisplayNames([uiLocale], { type: 'language' });
    return names.of(code) ?? code;
  } catch {
    return code;
  }
}

export function ttsDropdownLanguages(
  selected: string,
  uiLocale = 'en'
): string[] {
  const codes = new Set<string>(TTS_DROPDOWN_LANGUAGES);
  const current = canonicalSpeechLang(selected) || normalizeSpeechLang(selected);
  if (current) codes.add(current);
  return [...codes].sort((a, b) =>
    speechLanguageLabel(a, uiLocale).localeCompare(
      speechLanguageLabel(b, uiLocale),
      uiLocale
    )
  );
}
