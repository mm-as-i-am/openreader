import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useLocale } from '@/context/LocaleContext';
import { useTheme } from '@/context/ThemeContext';

export type SettingsOption<T extends string | number> = {
  value: T;
  label: string;
  fontFamily?: string;
};

type Props<T extends string | number> = {
  visible: boolean;
  title: string;
  options: SettingsOption<T>[];
  selected: T;
  onSelect: (value: T) => void;
  onClose: () => void;
};

export function SettingsOptionPicker<T extends string | number>({
  visible,
  title,
  options,
  selected,
  onSelect,
  onClose,
}: Props<T>) {
  const { t } = useLocale();
  const { colors } = useTheme();

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable
          style={[styles.sheet, { backgroundColor: colors.surface }]}
          onPress={(e) => e.stopPropagation()}
        >
          <Text style={[styles.title, { color: colors.text }]}>{title}</Text>
          <ScrollView
            style={styles.options}
            keyboardShouldPersistTaps="handled"
            nestedScrollEnabled
          >
            {options.map((opt) => {
              const checked = opt.value === selected;
              return (
                <Pressable
                  key={String(opt.value)}
                  style={styles.row}
                  onPress={() => {
                    onSelect(opt.value);
                    onClose();
                  }}
                >
                  <Text
                    style={[
                      styles.label,
                      { color: colors.text },
                      opt.fontFamily ? { fontFamily: opt.fontFamily } : null,
                    ]}
                  >
                    {opt.label}
                  </Text>
                  <View style={styles.checkSlot}>
                    {checked ? (
                      <Ionicons name="checkmark" size={22} color={colors.primary} />
                    ) : null}
                  </View>
                </Pressable>
              );
            })}
          </ScrollView>
          <Pressable style={styles.row} onPress={onClose}>
            <Text style={[styles.label, { color: colors.textSecondary }]}>{t('cancel')}</Text>
          </Pressable>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.4)',
    justifyContent: 'center',
    padding: 28,
  },
  sheet: {
    borderRadius: 8,
    paddingVertical: 8,
    overflow: 'hidden',
    maxHeight: '80%',
  },
  title: {
    fontSize: 16,
    fontWeight: '600',
    paddingHorizontal: 20,
    paddingVertical: 12,
  },
  options: {
    flexGrow: 0,
    flexShrink: 1,
  },
  row: {
    paddingHorizontal: 20,
    paddingVertical: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  label: {
    flex: 1,
    fontSize: 16,
  },
  checkSlot: {
    width: 22,
    height: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
