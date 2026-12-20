import { useState } from 'react';
import { ScrollView } from 'react-native';
import { AppBar } from '@/components/AppBar';
import { SettingsOptionPicker } from '@/components/settings/SettingsOptionPicker';
import {
  SettingsItems,
  SettingsNavRow,
  SettingsScreenBody,
} from '@/components/settings/SettingsRows';
import { useLocale } from '@/context/LocaleContext';
import {
  usePrefs,
  type ArticleLimit,
  type SyncIntervalHours,
  type SyncMode,
} from '@/context/PrefsContext';
import { safeBack } from '@/utils/navigation';
import {
  ARTICLE_LIMIT_OPTIONS,
  SYNC_INTERVAL_OPTIONS,
  SYNC_MODE_OPTIONS,
  articleLimitLabel,
  syncIntervalLabel,
  syncModeLabel,
} from '@/utils/settingsLabels';

type Picker = 'auto' | 'interval' | 'limit' | 'start' | null;

export default function SettingsSyncScreen() {
  const { t } = useLocale();
  const {
    autoUpdate,
    setAutoUpdate,
    syncIntervalHours,
    setSyncIntervalHours,
    articleLimitPerFeed,
    setArticleLimitPerFeed,
    syncOnStart,
    setSyncOnStart,
  } = usePrefs();
  const [picker, setPicker] = useState<Picker>(null);

  return (
    <SettingsScreenBody>
      <AppBar title={t('settingsSync')} leftIcon="arrow-back" onLeftPress={() => safeBack()} />
      <ScrollView>
        <SettingsItems>
          <SettingsNavRow
            title={t('autoUpdate')}
            hint={t('autoUpdateHint')}
            value={syncModeLabel(autoUpdate, t)}
            onPress={() => setPicker('auto')}
          />
          <SettingsNavRow
            title={t('syncInterval')}
            hint={t('syncIntervalHint')}
            value={syncIntervalLabel(syncIntervalHours, t)}
            onPress={() => setPicker('interval')}
          />
          <SettingsNavRow
            title={t('articleLimit')}
            hint={t('articleLimitHint')}
            value={articleLimitLabel(articleLimitPerFeed)}
            onPress={() => setPicker('limit')}
          />
          <SettingsNavRow
            title={t('syncOnStart')}
            hint={t('syncOnStartHint')}
            value={syncModeLabel(syncOnStart, t)}
            onPress={() => setPicker('start')}
          />
        </SettingsItems>
      </ScrollView>

      <SettingsOptionPicker<SyncMode>
        visible={picker === 'auto'}
        title={t('autoUpdate')}
        selected={autoUpdate}
        options={SYNC_MODE_OPTIONS.map((value) => ({
          value,
          label: syncModeLabel(value, t),
        }))}
        onSelect={setAutoUpdate}
        onClose={() => setPicker(null)}
      />
      <SettingsOptionPicker<SyncIntervalHours>
        visible={picker === 'interval'}
        title={t('syncInterval')}
        selected={syncIntervalHours}
        options={SYNC_INTERVAL_OPTIONS.map((value) => ({
          value,
          label: syncIntervalLabel(value, t),
        }))}
        onSelect={setSyncIntervalHours}
        onClose={() => setPicker(null)}
      />
      <SettingsOptionPicker<ArticleLimit>
        visible={picker === 'limit'}
        title={t('articleLimit')}
        selected={articleLimitPerFeed}
        options={ARTICLE_LIMIT_OPTIONS.map((value) => ({
          value,
          label: articleLimitLabel(value),
        }))}
        onSelect={setArticleLimitPerFeed}
        onClose={() => setPicker(null)}
      />
      <SettingsOptionPicker<SyncMode>
        visible={picker === 'start'}
        title={t('syncOnStart')}
        selected={syncOnStart}
        options={SYNC_MODE_OPTIONS.map((value) => ({
          value,
          label: syncModeLabel(value, t),
        }))}
        onSelect={setSyncOnStart}
        onClose={() => setPicker(null)}
      />
    </SettingsScreenBody>
  );
}
