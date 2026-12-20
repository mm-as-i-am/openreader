import { ScrollView } from 'react-native';
import { AppBar } from '@/components/AppBar';
import {
  SettingsItems,
  SettingsScreenBody,
  SettingsSwitchRow,
} from '@/components/settings/SettingsRows';
import { useLocale } from '@/context/LocaleContext';
import { usePrefs } from '@/context/PrefsContext';
import { safeBack } from '@/utils/navigation';

export default function SettingsPrivacyScreen() {
  const { t } = useLocale();
  const {
    loadRemoteImages,
    setLoadRemoteImages,
    loadFaviconDuckDuckGo,
    setLoadFaviconDuckDuckGo,
  } = usePrefs();

  return (
    <SettingsScreenBody>
      <AppBar title={t('settingsPrivacy')} leftIcon="arrow-back" onLeftPress={() => safeBack()} />
      <ScrollView>
        <SettingsItems>
          <SettingsSwitchRow
            title={t('loadRemoteImages')}
            hint={t('loadRemoteImagesHint')}
            value={loadRemoteImages}
            onValueChange={setLoadRemoteImages}
          />
          <SettingsSwitchRow
            title={t('loadFaviconDuckDuckGo')}
            hint={t('loadFaviconDuckDuckGoHint')}
            value={loadFaviconDuckDuckGo}
            onValueChange={setLoadFaviconDuckDuckGo}
          />
        </SettingsItems>
      </ScrollView>
    </SettingsScreenBody>
  );
}
