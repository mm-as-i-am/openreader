import { useCallback, useState } from 'react';
import { ActivityIndicator, Platform, ScrollView, StyleSheet } from 'react-native';
import { useSQLiteContext } from 'expo-sqlite';
import * as DocumentPicker from 'expo-document-picker';
import * as Sharing from 'expo-sharing';
import { File, Paths } from 'expo-file-system';
import { AppBar } from '@/components/AppBar';
import { EphemeralToast } from '@/components/EphemeralToast';
import { OpmlImportModal, useOpmlImport } from '@/components/OpmlImportModal';
import {
  SettingsItems,
  SettingsNavRow,
  SettingsScreenBody,
} from '@/components/settings/SettingsRows';
import { useLocale } from '@/context/LocaleContext';
import { useTheme } from '@/context/ThemeContext';
import { pickBackupFolder, writeOpmlToFolder } from '@/services/backup';
import { exportOpml } from '@/services/opml';
import { safeBack } from '@/utils/navigation';
import { readPickedDocumentText } from '@/utils/pickedFile';

export default function SettingsDataScreen() {
  const db = useSQLiteContext();
  const { t } = useLocale();
  const { colors } = useTheme();
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const { startImport, modalProps } = useOpmlImport();

  const onImport = useCallback(async () => {
    setBusy(true);
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: ['text/xml', 'application/xml', 'application/octet-stream', '*/*'],
        copyToCacheDirectory: true,
      });
      if (result.canceled || !result.assets?.[0]) return;
      const asset = result.assets[0];
      await startImport(() => readPickedDocumentText(asset));
    } catch {
      await startImport(async () => {
        throw new Error('opml_failed');
      });
    } finally {
      setBusy(false);
    }
  }, [startImport]);

  const onExport = useCallback(async () => {
    setBusy(true);
    try {
      if (Platform.OS === 'android') {
        const folder = await pickBackupFolder();
        if (!folder) return;
        await writeOpmlToFolder(db, folder);
        setToast(t('opmlExportDone'));
        return;
      }

      const xml = await exportOpml(db);
      if (Platform.OS === 'web') {
        const blob = new Blob([xml], { type: 'text/xml' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'feedr-subscriptions.opml';
        a.click();
        URL.revokeObjectURL(url);
        setToast(t('opmlExportDone'));
        return;
      }

      const out = new File(Paths.cache, 'feedr-subscriptions.opml');
      if (out.exists) out.delete();
      out.create();
      await out.write(xml);
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(out.uri, {
          mimeType: 'text/xml',
          dialogTitle: t('opmlExport'),
        });
      }
      setToast(t('opmlExportDone'));
    } catch {
      setToast(t('opmlFailed'));
    } finally {
      setBusy(false);
    }
  }, [db, t]);

  return (
    <SettingsScreenBody>
      <AppBar title={t('settingsData')} leftIcon="arrow-back" onLeftPress={() => safeBack()} />
      <ScrollView>
        <SettingsItems>
          <SettingsNavRow
            title={t('opmlImport')}
            onPress={() => void onImport()}
            disabled={busy}
          />
          <SettingsNavRow
            title={t('opmlExport')}
            onPress={() => void onExport()}
            disabled={busy}
          />
        </SettingsItems>
        {busy ? <ActivityIndicator style={styles.spinner} color={colors.primary} /> : null}
      </ScrollView>
      <EphemeralToast message={toast} onDismiss={() => setToast(null)} />
      <OpmlImportModal {...modalProps} />
    </SettingsScreenBody>
  );
}

const styles = StyleSheet.create({
  spinner: {
    marginTop: 16,
  },
});
