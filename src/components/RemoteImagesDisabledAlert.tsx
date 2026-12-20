import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { useLocale } from '@/context/LocaleContext';
import { useTheme } from '@/context/ThemeContext';

type Props = {
  visible: boolean;
  onClose: () => void;
};

export function RemoteImagesDisabledAlert({ visible, onClose }: Props) {
  const { t } = useLocale();
  const { colors } = useTheme();

  if (!visible) return null;

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable
          style={[styles.card, { backgroundColor: colors.surface }]}
          onPress={(e) => e.stopPropagation()}
        >
          <Text style={[styles.message, { color: colors.text }]}>
            {t('remoteImagesDisabledGlobally')}
          </Text>
          <View style={styles.actions}>
            <Pressable onPress={onClose} hitSlop={8}>
              <Text style={[styles.actionText, { color: colors.textSecondary }]}>
                {t('close').toUpperCase()}
              </Text>
            </Pressable>
            <Pressable
              onPress={() => {
                onClose();
                router.push('/settings/privacy');
              }}
              hitSlop={8}
            >
              <Text style={[styles.actionText, { color: colors.primary, fontWeight: '700' }]}>
                {t('openSettings').toUpperCase()}
              </Text>
            </Pressable>
          </View>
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
    padding: 24,
  },
  card: {
    borderRadius: 4,
    padding: 20,
    maxWidth: 420,
    width: '100%',
    alignSelf: 'center',
  },
  message: {
    fontSize: 16,
    lineHeight: 22,
  },
  actions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    alignItems: 'center',
    gap: 20,
    marginTop: 20,
  },
  actionText: {
    fontSize: 14,
    letterSpacing: 0.3,
  },
});
