import { useState } from 'react';
import { ScrollView } from 'react-native';
import { router, type Href } from 'expo-router';
import { AppBar } from '@/components/AppBar';
import { SettingsOptionPicker } from '@/components/settings/SettingsOptionPicker';
import {
  SettingsItems,
  SettingsNavRow,
  SettingsScreenBody,
  SettingsSwitchRow,
} from '@/components/settings/SettingsRows';
import { useLocale } from '@/context/LocaleContext';
import { usePrefs, type ThemePreference } from '@/context/PrefsContext';
import type { LocalePreference } from '@/i18n';
import { safeBack } from '@/utils/navigation';

type Picker = 'lang' | 'theme' | null;

const LANG_OPTIONS: LocalePreference[] = ['system', 'en', 'de'];
const THEME_OPTIONS: ThemePreference[] = ['system', 'light', 'dark'];

export default function SettingsLookScreen() {
  const { t, preference, setPreference } = useLocale();
  const {
    theme,
    setTheme,
    landscapeDualView,
    setLandscapeDualView,
    showAllArticles,
    setShowAllArticles,
    showStarredArticles,
    setShowStarredArticles,
    showTags,
    setShowTags,
  } = usePrefs();
  const [picker, setPicker] = useState<Picker>(null);

  const langLabel =
    preference === 'en'
      ? t('languageEnglish')
      : preference === 'de'
        ? t('languageGerman')
        : t('languageSystem');
  const themeLabel =
    theme === 'light'
      ? t('themeLight')
      : theme === 'dark'
        ? t('themeDark')
        : t('themeSystem');

  return (
    <SettingsScreenBody>
      <AppBar title={t('settingsLook')} leftIcon="arrow-back" onLeftPress={() => safeBack()} />
      <ScrollView>
        <SettingsItems>
          <SettingsNavRow
            title={t('language')}
            value={langLabel}
            onPress={() => setPicker('lang')}
          />
          <SettingsNavRow
            title={t('theme')}
            value={themeLabel}
            onPress={() => setPicker('theme')}
          />
          <SettingsSwitchRow
            title={t('landscapeDual')}
            hint={t('landscapeDualHint')}
            value={landscapeDualView}
            onValueChange={setLandscapeDualView}
          />
          <SettingsSwitchRow
            title={t('allArticles')}
            hint={t('showOnMainScreen')}
            value={showAllArticles}
            onValueChange={setShowAllArticles}
          />
          <SettingsSwitchRow
            title={t('starredArticles')}
            hint={t('showOnMainScreen')}
            value={showStarredArticles}
            onValueChange={setShowStarredArticles}
          />
          <SettingsSwitchRow
            title={t('tags')}
            hint={t('showAssignedTagsOnMainScreen')}
            value={showTags}
            onValueChange={setShowTags}
          />
          <SettingsNavRow
            title={t('showIntro')}
            onPress={() => router.push('/intro?intro=1' as Href)}
          />
        </SettingsItems>
      </ScrollView>

      <SettingsOptionPicker<LocalePreference>
        visible={picker === 'lang'}
        title={t('language')}
        selected={preference}
        options={LANG_OPTIONS.map((value) => ({
          value,
          label:
            value === 'en'
              ? t('languageEnglish')
              : value === 'de'
                ? t('languageGerman')
                : t('languageSystem'),
        }))}
        onSelect={(value) => void setPreference(value)}
        onClose={() => setPicker(null)}
      />
      <SettingsOptionPicker<ThemePreference>
        visible={picker === 'theme'}
        title={t('theme')}
        selected={theme}
        options={THEME_OPTIONS.map((value) => ({
          value,
          label:
            value === 'light'
              ? t('themeLight')
              : value === 'dark'
                ? t('themeDark')
                : t('themeSystem'),
        }))}
        onSelect={setTheme}
        onClose={() => setPicker(null)}
      />
    </SettingsScreenBody>
  );
}
