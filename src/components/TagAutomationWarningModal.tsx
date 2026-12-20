import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { useLocale } from '@/context/LocaleContext';
import { useTheme } from '@/context/ThemeContext';

type Props = {
  visible: boolean;
  message: string;
  matchCount: number;
  onOpenAutomation: () => void;
  onDelete: () => void;
  onDismiss: () => void;
};

export function TagAutomationWarningModal({
  visible,
  message,
  matchCount,
  onOpenAutomation,
  onDelete,
  onDismiss,
}: Props) {
  const { t } = useLocale();
  const { colors } = useTheme();

  if (!visible) return null;

  const openLabel = matchCount > 1 ? t('openAutomations') : t('openAutomation');

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onDismiss}>
      <Pressable style={styles.backdrop} onPress={onDismiss}>
        <Pressable
          style={[styles.card, { backgroundColor: colors.surface }]}
          onPress={(e) => e.stopPropagation()}
        >
          <Text style={[styles.headerTitle, { color: colors.text }]}>{t('deleteTag')}</Text>
          <Text style={[styles.message, { color: colors.textSecondary }]}>{message}</Text>
          <View style={styles.actions}>
            <Pressable onPress={onOpenAutomation} hitSlop={8}>
              <Text style={[styles.actionText, { color: colors.primary }]}>
                {openLabel.toUpperCase()}
              </Text>
            </Pressable>
            <Pressable onPress={onDelete} hitSlop={8}>
              <Text style={[styles.actionText, { color: colors.danger, fontWeight: '700' }]}>
                {t('delete').toUpperCase()}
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
  headerTitle: {
    fontSize: 18,
    fontWeight: '600',
    marginBottom: 12,
  },
  message: {
    fontSize: 15,
    lineHeight: 22,
  },
  actions: {
    marginTop: 20,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 16,
  },
  actionText: {
    fontSize: 14,
    letterSpacing: 0.3,
  },
});
