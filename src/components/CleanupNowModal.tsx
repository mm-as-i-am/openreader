import {
  ActivityIndicator,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { MenuCheckbox } from '@/components/MenuCheckbox';
import { useLocale } from '@/context/LocaleContext';
import { useTheme } from '@/context/ThemeContext';
import type { CleanupNowProgress } from '@/services/cleanup';

type Phase = 'confirm' | 'running' | 'done';

type Props = {
  visible: boolean;
  phase: Phase;
  includeSaved: boolean;
  progress: CleanupNowProgress;
  deletedCount: number;
  onToggleIncludeSaved: () => void;
  onCancel: () => void;
  onConfirm: () => void;
  onClose: () => void;
};

export function CleanupNowModal({
  visible,
  phase,
  includeSaved,
  progress,
  deletedCount,
  onToggleIncludeSaved,
  onCancel,
  onConfirm,
  onClose,
}: Props) {
  const { t } = useLocale();
  const { colors } = useTheme();

  if (!visible) return null;

  const running = phase === 'running';

  return (
    <Modal
      visible
      transparent
      animationType="fade"
      onRequestClose={running ? undefined : phase === 'confirm' ? onCancel : onClose}
    >
      <Pressable
        style={styles.backdrop}
        onPress={running ? undefined : phase === 'confirm' ? onCancel : onClose}
      >
        <Pressable
          style={[styles.card, { backgroundColor: colors.surface }]}
          onPress={(e) => e.stopPropagation()}
        >
          <Text style={[styles.headerTitle, { color: colors.text }]}>
            {running ? t('cleanupNowRunning') : t('cleanupNow')}
          </Text>
          {phase === 'confirm' ? (
            <>
              <Text style={[styles.message, { color: colors.text }]}>
                {t('cleanupNowConfirm')}
              </Text>
              <Pressable style={styles.checkRow} onPress={onToggleIncludeSaved}>
                <MenuCheckbox checked={includeSaved} />
                <Text style={[styles.checkLabel, { color: colors.text }]}>
                  {t('cleanupNowIncludeSaved')}
                </Text>
              </Pressable>
              <View style={styles.actions}>
                <View style={styles.spacer} />
                <Pressable onPress={onCancel} hitSlop={8}>
                  <Text style={[styles.actionText, { color: colors.textSecondary }]}>
                    {t('cancel').toUpperCase()}
                  </Text>
                </Pressable>
                <Pressable onPress={onConfirm} hitSlop={8}>
                  <Text
                    style={[
                      styles.actionText,
                      { color: colors.primary, fontWeight: '700' },
                    ]}
                  >
                    {t('cleanupNow').toUpperCase()}
                  </Text>
                </Pressable>
              </View>
            </>
          ) : null}
          {phase === 'running' ? (
            <View style={styles.progressBlock}>
              <ActivityIndicator color={colors.primary} />
              <Text style={[styles.progressText, { color: colors.textSecondary }]}>
                {t('cleanupNowProgress', {
                  current: String(progress.current),
                  total: String(progress.total),
                })}
              </Text>
            </View>
          ) : null}
          {phase === 'done' ? (
            <>
              <Text style={[styles.message, { color: colors.text }]}>
                {t('cleanupNowDone', { count: deletedCount })}
              </Text>
              <View style={styles.actions}>
                <View style={styles.spacer} />
                <Pressable onPress={onClose} hitSlop={8}>
                  <Text
                    style={[
                      styles.actionText,
                      { color: colors.primary, fontWeight: '700' },
                    ]}
                  >
                    {t('confirm').toUpperCase()}
                  </Text>
                </Pressable>
              </View>
            </>
          ) : null}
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
  },
  checkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 16,
  },
  checkLabel: {
    flex: 1,
    fontSize: 15,
  },
  progressBlock: {
    alignItems: 'center',
    gap: 10,
    paddingVertical: 8,
  },
  progressText: {
    fontSize: 14,
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 20,
    marginTop: 20,
  },
  spacer: { flex: 1 },
  actionText: {
    fontSize: 14,
    letterSpacing: 0.3,
  },
});
