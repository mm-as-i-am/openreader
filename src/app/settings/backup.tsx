import { useCallback, useState } from 'react';
import { ActivityIndicator, Platform, ScrollView, StyleSheet } from 'react-native';
import { useSQLiteContext } from 'expo-sqlite';
import * as DocumentPicker from 'expo-document-picker';
import { File } from 'expo-file-system';
import { AppBar } from '@/components/AppBar';
import { EphemeralToast } from '@/components/EphemeralToast';
import { SettingsOptionPicker } from '@/components/settings/SettingsOptionPicker';
import {
  SettingsItems,
  SettingsNavRow,
  SettingsScreenBody,
} from '@/components/settings/SettingsRows';
import { useLocale } from '@/context/LocaleContext';
import { usePrefs, type AutoBackupSchedule } from '@/context/PrefsContext';
import { useTheme } from '@/context/ThemeContext';
import {
  pickBackupFolder,
  restoreBackup,
  shareBackupNow,
  writeBackupToFolder,
} from '@/services/backup';
import { confirmAction } from '@/utils/confirm';
import { safeBack } from '@/utils/navigation';

function scheduleLabel(schedule: AutoBackupSchedule, t: (k: string) => string): string {
  if (schedule === 'daily') return t('backupAutoDaily');
  if (schedule === 'weekly') return t('backupAutoWeekly');
  return t('backupAutoOff');
}

function folderDisplay(uri: string | null): string | undefined {
  if (!uri) return undefined;
  try {
    const decoded = decodeURIComponent(uri);
    const parts = decoded.split(/[/:]/).filter(Boolean);
    return parts[parts.length - 1] || uri;
  } catch {
    return uri;
  }
}

export default function SettingsBackupScreen() {
  const db = useSQLiteContext();
  const { t } = useLocale();
  const { colors } = useTheme();
  const {
    autoBackup,
    setAutoBackup,
    autoBackupFolderUri,
    setAutoBackupFolderUri,
    setLastAutoBackupAt,
    replacePrefs,
  } = usePrefs();
  const [pickerOpen, setPickerOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const onBackupNow = useCallback(async () => {
    setBusy(true);
    try {
      if (Platform.OS === 'android') {
        const folder = await pickBackupFolder();
        if (!folder) return;
        await writeBackupToFolder(db, folder);
        if (autoBackup !== 'off') {
          setAutoBackupFolderUri(folder);
        }
      } else if (autoBackupFolderUri && Platform.OS !== 'web') {
        await writeBackupToFolder(db, autoBackupFolderUri);
      } else {
        await shareBackupNow(db);
      }
      setLastAutoBackupAt(Date.now());
      setToast(t('backupDone'));
    } catch {
      setToast(t('backupFailed'));
    } finally {
      setBusy(false);
    }
  }, [
    autoBackup,
    autoBackupFolderUri,
    db,
    setAutoBackupFolderUri,
    setLastAutoBackupAt,
    t,
  ]);

  const ensureFolder = useCallback(async (): Promise<string | null> => {
    if (Platform.OS === 'web') {
      setToast(t('backupFolderUnavailable'));
      return null;
    }
    const uri = await pickBackupFolder();
    if (uri) setAutoBackupFolderUri(uri);
    return uri;
  }, [setAutoBackupFolderUri, t]);

  const onSelectSchedule = useCallback(
    async (value: AutoBackupSchedule) => {
      if (value === 'off') {
        setAutoBackup('off');
        return;
      }
      let folder = autoBackupFolderUri;
      if (!folder) {
        folder = await ensureFolder();
        if (!folder) {
          setAutoBackup('off');
          return;
        }
      }
      setAutoBackup(value);
    },
    [autoBackupFolderUri, ensureFolder, setAutoBackup]
  );

  const onRestore = useCallback(async () => {
    const ok = await confirmAction({
      title: t('backupRestoreConfirmTitle'),
      message: t('backupRestoreConfirmMessage'),
      confirmLabel: t('confirm'),
      cancelLabel: t('cancel'),
      destructive: true,
    });
    if (!ok) return;

    setBusy(true);
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: ['application/json', 'text/json', 'text/plain', '*/*'],
        copyToCacheDirectory: true,
      });
      if (result.canceled || !result.assets?.[0]) return;
      const file = new File(result.assets[0].uri);
      const json = await file.text();
      const { imported, failed, prefs } = await restoreBackup(db, json);
      replacePrefs(prefs);
      if (failed) {
        setToast(t('backupRestoredPartial', { imported, failed }));
      } else {
        setToast(t('backupRestored', { imported }));
      }
    } catch {
      setToast(t('backupFailed'));
    } finally {
      setBusy(false);
    }
  }, [db, replacePrefs, t]);

  return (
    <SettingsScreenBody>
      <AppBar
        title={t('settingsBackup')}
        leftIcon="arrow-back"
        onLeftPress={() => safeBack()}
      />
      <ScrollView>
        <SettingsItems>
          <SettingsNavRow
            title={t('backupNow')}
            hint={t('backupNowHint')}
            onPress={() => void onBackupNow()}
            disabled={busy}
          />

          <SettingsNavRow
            title={t('backupAuto')}
            hint={t('backupAutoHint')}
            value={scheduleLabel(autoBackup, t)}
            onPress={() => setPickerOpen(true)}
          />

          {autoBackup !== 'off' ? (
            <SettingsNavRow
              title={t('backupFolder')}
              hint={t('backupFolderHint')}
              value={folderDisplay(autoBackupFolderUri) ?? t('backupFolderPick')}
              onPress={() => void ensureFolder()}
            />
          ) : null}

          <SettingsNavRow
            title={t('backupRestore')}
            hint={t('backupRestoreHint')}
            onPress={() => void onRestore()}
            disabled={busy}
          />
        </SettingsItems>

        {busy ? <ActivityIndicator style={styles.spinner} color={colors.primary} /> : null}
      </ScrollView>

      <EphemeralToast message={toast} onDismiss={() => setToast(null)} />

      <SettingsOptionPicker<AutoBackupSchedule>
        visible={pickerOpen}
        title={t('backupAuto')}
        selected={autoBackup}
        options={[
          { value: 'off', label: t('backupAutoOff') },
          { value: 'daily', label: t('backupAutoDaily') },
          { value: 'weekly', label: t('backupAutoWeekly') },
        ]}
        onSelect={(value) => {
          setPickerOpen(false);
          void onSelectSchedule(value);
        }}
        onClose={() => setPickerOpen(false)}
      />
    </SettingsScreenBody>
  );
}

const styles = StyleSheet.create({
  spinner: {
    marginTop: 16,
  },
});
