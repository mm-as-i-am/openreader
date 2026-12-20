import { I18n } from 'i18n-js';
import * as Localization from 'expo-localization';
import AsyncStorage from '@react-native-async-storage/async-storage';
import en from './en';
import de from './de';

export type LocalePreference = 'system' | 'en' | 'de';

const STORAGE_KEY = 'feedr.locale';

export const i18n = new I18n({ en, de });
i18n.defaultLocale = 'en';
i18n.enableFallback = true;

function deviceLocale(): 'en' | 'de' {
  const code = Localization.getLocales()[0]?.languageCode ?? 'en';
  return code === 'de' ? 'de' : 'en';
}

export function resolveLocale(preference: LocalePreference): 'en' | 'de' {
  if (preference === 'system') return deviceLocale();
  return preference;
}

export async function loadLocalePreference(): Promise<LocalePreference> {
  const value = await AsyncStorage.getItem(STORAGE_KEY);
  if (value === 'en' || value === 'de' || value === 'system') return value;
  return 'system';
}

export async function saveLocalePreference(preference: LocalePreference): Promise<void> {
  await AsyncStorage.setItem(STORAGE_KEY, preference);
}

export function applyLocale(preference: LocalePreference): 'en' | 'de' {
  const locale = resolveLocale(preference);
  i18n.locale = locale;
  return locale;
}

/**
 * Feedly /v3/search/feeds `locale` hint (e.g. "pt", "fr_FR").
 * Prefer language_REGION when the device region matches the UI language.
 */
export function feedlyLocaleHint(uiLocale: 'en' | 'de'): string {
  const device = Localization.getLocales()[0];
  const region =
    device?.languageCode === uiLocale && device.regionCode
      ? device.regionCode.toUpperCase()
      : uiLocale === 'de'
        ? 'DE'
        : 'US';
  return `${uiLocale}_${region}`;
}

export function t(key: string, options?: Record<string, string | number>): string {
  return i18n.t(key, options);
}
