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
import { usePrefs, type MarkReadFabSide } from '@/context/PrefsContext';
import { safeBack } from '@/utils/navigation';

export default function SettingsMarkReadScreen() {
  const { t } = useLocale();
  const {
    markReadFabSide,
    setMarkReadFabSide,
    markReadConfirm,
    setMarkReadConfirm,
  } = usePrefs();
  const [posOpen, setPosOpen] = useState(false);

  return (
    <SettingsScreenBody>
      <AppBar
        title={t('markAllReadButton')}
        leftIcon="arrow-back"
        onLeftPress={() => safeBack()}
      />
      <ScrollView>
        <SettingsItems>
          <SettingsNavRow
            title={t('markReadPosition')}
            value={
              markReadFabSide === 'left'
                ? t('markReadPositionLeft')
                : markReadFabSide === 'hidden'
                  ? t('markReadPositionHidden')
                  : t('markReadPositionRight')
            }
            onPress={() => setPosOpen(true)}
          />
          <SettingsSwitchRow
            title={t('markReadShowConfirm')}
            hint={t('markReadShowConfirmHint')}
            value={markReadConfirm}
            onValueChange={setMarkReadConfirm}
          />
        </SettingsItems>
      </ScrollView>

      <SettingsOptionPicker<MarkReadFabSide>
        visible={posOpen}
        title={t('markReadPosition')}
        selected={markReadFabSide}
        options={[
          { value: 'left', label: t('markReadPositionLeft') },
          { value: 'right', label: t('markReadPositionRight') },
          { value: 'hidden', label: t('markReadPositionHidden') },
        ]}
        onSelect={setMarkReadFabSide}
        onClose={() => setPosOpen(false)}
      />
    </SettingsScreenBody>
  );
}
