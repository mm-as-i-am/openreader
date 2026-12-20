import { useState } from 'react';
import { ScrollView } from 'react-native';
import { useSQLiteContext } from 'expo-sqlite';
import { AppBar } from '@/components/AppBar';
import { CleanupNowModal } from '@/components/CleanupNowModal';
import { SettingsOptionPicker } from '@/components/settings/SettingsOptionPicker';
import {
  SettingsItems,
  SettingsNavRow,
  SettingsScreenBody,
  SettingsSwitchRow,
} from '@/components/settings/SettingsRows';
import { useLocale } from '@/context/LocaleContext';
import { usePrefs, type CleanupAge } from '@/context/PrefsContext';
import { runCleanupNow, type CleanupNowProgress } from '@/services/cleanup';
import { safeBack } from '@/utils/navigation';
import {
  CLEANUP_AGE_OPTIONS,
  cleanupAgeLabel,
} from '@/utils/settingsLabels';

type Picker = 'read' | 'unread' | null;
type CleanupPhase = 'confirm' | 'running' | 'done';

export default function SettingsCacheScreen() {
  const db = useSQLiteContext();
  const { t } = useLocale();
  const {
    cleanupReadAge,
    setCleanupReadAge,
    cleanupUnreadAge,
    setCleanupUnreadAge,
    keepStarredOnCleanup,
    setKeepStarredOnCleanup,
  } = usePrefs();
  const [picker, setPicker] = useState<Picker>(null);
  const [cleanupOpen, setCleanupOpen] = useState(false);
  const [cleanupPhase, setCleanupPhase] = useState<CleanupPhase>('confirm');
  const [includeSaved, setIncludeSaved] = useState(false);
  const [progress, setProgress] = useState<CleanupNowProgress>({
    current: 0,
    total: 0,
  });
  const [deletedCount, setDeletedCount] = useState(0);

  const openCleanup = () => {
    setIncludeSaved(false);
    setCleanupPhase('confirm');
    setProgress({ current: 0, total: 0 });
    setDeletedCount(0);
    setCleanupOpen(true);
  };

  const closeCleanup = () => {
    if (cleanupPhase === 'running') return;
    setCleanupOpen(false);
  };

  const startCleanup = async () => {
    setCleanupPhase('running');
    setProgress({ current: 0, total: 0 });
    try {
      const deleted = await runCleanupNow(db, {
        includeStarredAndTagged: includeSaved,
        onProgress: setProgress,
      });
      setDeletedCount(deleted);
    } catch {
      setDeletedCount(0);
    } finally {
      setCleanupPhase('done');
    }
  };

  return (
    <SettingsScreenBody>
      <AppBar title={t('settingsCache')} leftIcon="arrow-back" onLeftPress={() => safeBack()} />
      <ScrollView>
        <SettingsItems>
          <SettingsNavRow
            title={t('cleanupRead')}
            hint={t('cleanupReadHint')}
            value={cleanupAgeLabel(cleanupReadAge, t)}
            onPress={() => setPicker('read')}
          />
          <SettingsNavRow
            title={t('cleanupUnread')}
            hint={t('cleanupUnreadHint')}
            value={cleanupAgeLabel(cleanupUnreadAge, t)}
            onPress={() => setPicker('unread')}
          />
          <SettingsSwitchRow
            title={t('keepStarred')}
            hint={t('keepStarredHint')}
            value={keepStarredOnCleanup}
            onValueChange={setKeepStarredOnCleanup}
          />
          <SettingsNavRow
            title={t('cleanupNow')}
            onPress={openCleanup}
            disabled={cleanupPhase === 'running'}
          />
        </SettingsItems>
      </ScrollView>

      <SettingsOptionPicker<CleanupAge>
        visible={picker === 'read'}
        title={t('cleanupRead')}
        selected={cleanupReadAge}
        options={CLEANUP_AGE_OPTIONS.map((value) => ({
          value,
          label: cleanupAgeLabel(value, t),
        }))}
        onSelect={setCleanupReadAge}
        onClose={() => setPicker(null)}
      />
      <SettingsOptionPicker<CleanupAge>
        visible={picker === 'unread'}
        title={t('cleanupUnread')}
        selected={cleanupUnreadAge}
        options={CLEANUP_AGE_OPTIONS.map((value) => ({
          value,
          label: cleanupAgeLabel(value, t),
        }))}
        onSelect={setCleanupUnreadAge}
        onClose={() => setPicker(null)}
      />
      <CleanupNowModal
        visible={cleanupOpen}
        phase={cleanupPhase}
        includeSaved={includeSaved}
        progress={progress}
        deletedCount={deletedCount}
        onToggleIncludeSaved={() => setIncludeSaved((value) => !value)}
        onCancel={closeCleanup}
        onConfirm={() => void startCleanup()}
        onClose={closeCleanup}
      />
    </SettingsScreenBody>
  );
}
