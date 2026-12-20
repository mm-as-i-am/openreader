import { ScrollView, StyleSheet, Text } from 'react-native';
import Constants from 'expo-constants';
import { router, type Href } from 'expo-router';
import { AppBar } from '@/components/AppBar';
import {
  SettingsGroupRow,
  SettingsItems,
  SettingsScreenBody,
} from '@/components/settings/SettingsRows';
import { useLocale } from '@/context/LocaleContext';
import { useTheme } from '@/context/ThemeContext';
import { safeBack } from '@/utils/navigation';

function versionLabel(): string {
  const version =
    Constants.expoConfig?.version ?? Constants.nativeAppVersion ?? '1.0.0';
  const androidCode = (
    Constants.expoConfig?.android as { versionCode?: number } | undefined
  )?.versionCode;
  const iosBuild = (
    Constants.expoConfig?.ios as { buildNumber?: string } | undefined
  )?.buildNumber;
  const build =
    Constants.nativeBuildVersion ??
    (androidCode != null ? String(androidCode) : null) ??
    iosBuild ??
    '1';
  return `${version} (${build})`;
}

export default function SettingsHubScreen() {
  const { t } = useLocale();
  const { colors } = useTheme();

  return (
    <SettingsScreenBody>
      <AppBar title={t('settings')} leftIcon="arrow-back" onLeftPress={() => safeBack()} />
      <ScrollView contentContainerStyle={styles.scroll}>
        <SettingsItems>
          <SettingsGroupRow
            icon="sync-outline"
            title={t('settingsSync')}
            onPress={() => router.push('/settings/sync' as Href)}
          />
          <SettingsGroupRow
            icon="notifications-outline"
            title={t('settingsNotifications')}
            onPress={() => router.push('/settings/notifications' as Href)}
          />
          <SettingsGroupRow
            icon="trash-outline"
            title={t('settingsCache')}
            onPress={() => router.push('/settings/cache' as Href)}
          />
          <SettingsGroupRow
            icon="color-palette-outline"
            title={t('settingsLook')}
            onPress={() => router.push('/settings/look' as Href)}
          />
          <SettingsGroupRow
            icon="book-outline"
            title={t('settingsReading')}
            onPress={() => router.push('/settings/reading' as Href)}
          />
          <SettingsGroupRow
            icon="shield-checkmark-outline"
            title={t('settingsPrivacy')}
            onPress={() => router.push('/settings/privacy' as Href)}
          />
          <SettingsGroupRow
            icon="lock-closed-outline"
            title={t('settingsSecurity')}
            onPress={() => router.push('/settings/security' as Href)}
          />
          <SettingsGroupRow
            icon="cloud-upload-outline"
            title={t('settingsBackup')}
            onPress={() => router.push('/settings/backup' as Href)}
          />
          <SettingsGroupRow
            icon="folder-open-outline"
            title={t('settingsData')}
            onPress={() => router.push('/settings/data' as Href)}
          />
        </SettingsItems>
        <Text style={[styles.version, { color: colors.textMuted }]}>{versionLabel()}</Text>
      </ScrollView>
    </SettingsScreenBody>
  );
}

const styles = StyleSheet.create({
  scroll: { flexGrow: 1, paddingBottom: 32 },
  version: {
    marginTop: 28,
    textAlign: 'center',
    fontSize: 13,
  },
});
