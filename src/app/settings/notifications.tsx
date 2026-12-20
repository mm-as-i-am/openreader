import { useState } from 'react';
import { ScrollView } from 'react-native';
import { AppBar } from '@/components/AppBar';
import { SettingsOptionPicker } from '@/components/settings/SettingsOptionPicker';
import {
  SettingsItems,
  SettingsNavRow,
  SettingsScreenBody,
  SettingsSwitchRow,
} from '@/components/settings/SettingsRows';
import { useLocale } from '@/context/LocaleContext';
import { usePrefs, type NotificationSoundId } from '@/context/PrefsContext';
import {
  configureNotificationChannel,
  ensureNotificationPermissions,
} from '@/services/notify';
import { safeBack } from '@/utils/navigation';
import { SOUND_OPTIONS, soundLabel } from '@/utils/settingsLabels';

export default function SettingsNotificationsScreen() {
  const { t } = useLocale();
  const prefs = usePrefs();
  const {
    showNotifications,
    setShowNotifications,
    playNotificationSound,
    setPlayNotificationSound,
    notificationSound,
    setNotificationSound,
    vibrateOnNew,
    setVibrateOnNew,
    ledOnNew,
    setLedOnNew,
  } = prefs;
  const [soundOpen, setSoundOpen] = useState(false);

  const refreshChannel = () => {
    void configureNotificationChannel(prefs).catch(() => undefined);
  };

  const onToggleNotifications = (on: boolean) => {
    setShowNotifications(on);
    if (on) {
      void (async () => {
        await ensureNotificationPermissions(true);
        await configureNotificationChannel({ ...prefs, showNotifications: true });
      })();
    }
  };

  return (
    <SettingsScreenBody>
      <AppBar
        title={t('settingsNotifications')}
        leftIcon="arrow-back"
        onLeftPress={() => safeBack()}
      />
      <ScrollView>
        <SettingsItems>
          <SettingsSwitchRow
            title={t('showNotifications')}
            hint={t('showNotificationsHint')}
            value={showNotifications}
            onValueChange={onToggleNotifications}
          />
          <SettingsSwitchRow
            title={t('playSound')}
            hint={t('playSoundHint')}
            value={playNotificationSound}
            onValueChange={(on) => {
              setPlayNotificationSound(on);
              refreshChannel();
            }}
          />
          <SettingsNavRow
            title={t('selectSound')}
            hint={t('selectSoundHint')}
            value={soundLabel(notificationSound, t)}
            disabled={!playNotificationSound}
            onPress={() => setSoundOpen(true)}
          />
          <SettingsSwitchRow
            title={t('vibrate')}
            hint={t('vibrateHint')}
            value={vibrateOnNew}
            onValueChange={(on) => {
              setVibrateOnNew(on);
              refreshChannel();
            }}
          />
          <SettingsSwitchRow
            title={t('ledBlink')}
            hint={t('ledBlinkHint')}
            value={ledOnNew}
            onValueChange={(on) => {
              setLedOnNew(on);
              refreshChannel();
            }}
          />
        </SettingsItems>
      </ScrollView>

      <SettingsOptionPicker<NotificationSoundId>
        visible={soundOpen}
        title={t('selectSound')}
        selected={notificationSound}
        options={SOUND_OPTIONS.map((value) => ({
          value,
          label: soundLabel(value, t),
        }))}
        onSelect={setNotificationSound}
        onClose={() => setSoundOpen(false)}
      />
    </SettingsScreenBody>
  );
}
