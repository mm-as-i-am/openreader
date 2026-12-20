import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppSwitch } from '@/components/AppSwitch';
import { useLocale } from '@/context/LocaleContext';
import { usePrefs } from '@/context/PrefsContext';
import { useTheme } from '@/context/ThemeContext';

type Props = {
  visible: boolean;
  onClose: () => void;
  onEditAll: () => void;
};

export function TagsOverflowMenu({ visible, onClose, onEditAll }: Props) {
  const { t } = useLocale();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { showTags, setShowTags } = usePrefs();

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable
        style={[styles.backdrop, { paddingTop: insets.top + 48 }]}
        onPress={onClose}
      >
        <View style={[styles.menu, { backgroundColor: colors.surface }]}>
          <Pressable
            style={styles.row}
            onPress={() => {
              onClose();
              onEditAll();
            }}
          >
            <Text style={[styles.label, { color: colors.text }]}>{t('editAll')}</Text>
          </Pressable>
          <View style={styles.row}>
            <Text style={[styles.label, { color: colors.text }]} numberOfLines={2}>
              {t('showAssignedOnMainScreen')}
            </Text>
            <AppSwitch
              value={showTags}
              onValueChange={(on) => {
                setShowTags(on);
                onClose();
              }}
              variant="surface"
            />
          </View>
        </View>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.2)',
    alignItems: 'flex-end',
    paddingRight: 8,
  },
  menu: {
    minWidth: 280,
    maxWidth: 320,
    borderRadius: 4,
    elevation: 8,
    shadowColor: '#000',
    shadowOpacity: 0.28,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 3 },
    paddingVertical: 6,
  },
  row: {
    paddingHorizontal: 18,
    paddingVertical: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  label: {
    flex: 1,
    flexShrink: 1,
    fontSize: 15,
  },
});
