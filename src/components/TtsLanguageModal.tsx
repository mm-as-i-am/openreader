import { useEffect, useMemo, useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { SettingsOptionPicker } from '@/components/settings/SettingsOptionPicker';
import { useLocale } from '@/context/LocaleContext';
import { useTheme } from '@/context/ThemeContext';
import {
  availableSpeechLanguages,
  isSpeechLanguageAvailable,
  normalizeSpeechLang,
  speechLanguageLabel,
  ttsDropdownLanguages,
} from '@/utils/speechLanguage';

type Props = {
  visible: boolean;
  selected: string;
  onCancel: () => void;
  onSave: (language: string) => void;
};

export function TtsLanguageModal({
  visible,
  selected,
  onCancel,
  onSave,
}: Props) {
  const { t, locale } = useLocale();
  const { colors } = useTheme();
  const [language, setLanguage] = useState(
    () => normalizeSpeechLang(selected) || 'en'
  );
  const [available, setAvailable] = useState<string[]>([]);
  const [voicesReady, setVoicesReady] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);

  useEffect(() => {
    if (!visible) return;
    let cancelled = false;
    void (async () => {
      try {
        const Speech = await import('expo-speech');
        const voices = await Speech.getAvailableVoicesAsync();
        if (!cancelled) setAvailable(availableSpeechLanguages(voices));
      } catch {
        if (!cancelled) setAvailable([]);
      } finally {
        if (!cancelled) setVoicesReady(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [visible]);

  const options = useMemo(
    () => ttsDropdownLanguages(language, locale),
    [language, locale]
  );
  const unavailable =
    voicesReady && !isSpeechLanguageAvailable(language, available);
  const saveDisabled = !voicesReady || unavailable;
  const availableLabels = available
    .map((code) => speechLanguageLabel(code, locale))
    .join(', ');

  return (
    <>
      <Modal
        visible={visible}
        transparent
        animationType="fade"
        onRequestClose={onCancel}
      >
        <Pressable style={styles.backdrop} onPress={onCancel}>
          <Pressable
            style={[styles.card, { backgroundColor: colors.surface }]}
            onPress={(e) => e.stopPropagation()}
          >
            <Text style={[styles.message, { color: colors.text }]}>
              {t('ttsLanguageHint')}
            </Text>
            <Pressable
              style={[
                styles.dropdown,
                {
                  backgroundColor: colors.background,
                  borderColor: colors.border,
                },
              ]}
              onPress={() => setPickerOpen(true)}
            >
              <Text
                style={[styles.dropdownValue, { color: colors.text }]}
                numberOfLines={1}
              >
                {speechLanguageLabel(language, locale)}
              </Text>
              <Ionicons name="caret-down" size={14} color={colors.textSecondary} />
            </Pressable>
            {unavailable ? (
              <Text style={[styles.error, { color: colors.danger }]}>
                {available.length
                  ? t('ttsLanguageUnavailable', { languages: availableLabels })
                  : t('ttsLanguageNoneAvailable')}
              </Text>
            ) : null}
            <View style={styles.actions}>
              <Pressable onPress={onCancel} hitSlop={8}>
                <Text style={[styles.actionText, { color: colors.textSecondary }]}>
                  {t('cancel').toUpperCase()}
                </Text>
              </Pressable>
              <Pressable
                onPress={() => {
                  if (saveDisabled) return;
                  onSave(normalizeSpeechLang(language));
                }}
                hitSlop={8}
                disabled={saveDisabled}
              >
                <Text
                  style={[
                    styles.actionText,
                    {
                      color: saveDisabled ? colors.textMuted : colors.primary,
                      fontWeight: '700',
                    },
                  ]}
                >
                  {t('save').toUpperCase()}
                </Text>
              </Pressable>
            </View>
          </Pressable>
        </Pressable>
      </Modal>
      <SettingsOptionPicker
        visible={pickerOpen}
        title={t('ttsLanguage')}
        selected={language}
        options={options.map((value) => ({
          value,
          label: speechLanguageLabel(value, locale),
        }))}
        onSelect={setLanguage}
        onClose={() => setPickerOpen(false)}
      />
    </>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.4)',
    justifyContent: 'center',
    padding: 28,
  },
  card: {
    borderRadius: 8,
    paddingHorizontal: 20,
    paddingTop: 18,
    paddingBottom: 12,
  },
  message: {
    fontSize: 15,
    lineHeight: 21,
    marginBottom: 12,
  },
  dropdown: {
    minHeight: 44,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 6,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  dropdownValue: {
    flex: 1,
    fontSize: 16,
  },
  error: {
    marginTop: 10,
    fontSize: 13,
    lineHeight: 18,
  },
  actions: {
    marginTop: 16,
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 20,
  },
  actionText: {
    fontSize: 14,
    letterSpacing: 0.3,
  },
});
