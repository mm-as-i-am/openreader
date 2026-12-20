import { useEffect, useState } from 'react';
import { Alert, Platform, ScrollView } from 'react-native';
import { AppBar } from '@/components/AppBar';
import { useAppLock } from '@/components/AppLockGate';
import {
  SettingsItems,
  SettingsScreenBody,
  SettingsSwitchRow,
} from '@/components/settings/SettingsRows';
import { useLocale } from '@/context/LocaleContext';
import { usePrefs } from '@/context/PrefsContext';
import {
  authenticateBiometric,
  biometricsEnrolled,
  biometricsSupported,
  isNativeSecurityAvailable,
} from '@/services/appLock';
import { safeBack } from '@/utils/navigation';

function notify(message: string) {
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    window.alert(message);
    return;
  }
  Alert.alert(message);
}

export default function SettingsSecurityScreen() {
  const { t } = useLocale();
  const native = isNativeSecurityAvailable();
  const { markUnlocked } = useAppLock();
  const {
    biometricLock,
    setBiometricLock,
    disableScreenshots,
    setDisableScreenshots,
  } = usePrefs();
  const [supported, setSupported] = useState<boolean | null>(native ? null : false);

  useEffect(() => {
    if (!native) return;
    let cancelled = false;
    void biometricsSupported().then((value) => {
      if (!cancelled) setSupported(value);
    });
    return () => {
      cancelled = true;
    };
  }, [native]);

  const biometricDisabled = !native || supported !== true;
  const biometricWarning = !native
    ? t('securityNativeOnly')
    : supported === false
      ? t('biometricUnsupported')
      : undefined;

  const onBiometricChange = async (next: boolean) => {
    if (!native || supported !== true) return;
    if (next) {
      const enrolled = await biometricsEnrolled();
      if (!enrolled) {
        notify(t('biometricNotEnrolled'));
        return;
      }
    }
    const result = await authenticateBiometric({
      promptMessage: t('biometricPrompt'),
      cancelLabel: t('cancel'),
    });
    if (!result.success) return;
    setBiometricLock(next);
    if (next) markUnlocked();
  };

  return (
    <SettingsScreenBody>
      <AppBar
        title={t('settingsSecurity')}
        leftIcon="arrow-back"
        onLeftPress={() => safeBack()}
      />
      <ScrollView>
        <SettingsItems>
          <SettingsSwitchRow
            title={t('biometricLock')}
            hint={t('biometricLockHint')}
            warning={biometricWarning}
            value={native && supported === true ? biometricLock : false}
            disabled={biometricDisabled}
            onValueChange={(next) => void onBiometricChange(next)}
          />
          <SettingsSwitchRow
            title={t('disableScreenshots')}
            hint={t('disableScreenshotsHint')}
            warning={native ? undefined : t('securityNativeOnly')}
            value={native ? disableScreenshots : false}
            disabled={!native}
            onValueChange={setDisableScreenshots}
          />
        </SettingsItems>
      </ScrollView>
    </SettingsScreenBody>
  );
}
