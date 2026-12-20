import { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSQLiteContext } from 'expo-sqlite';
import { useLocale } from '@/context/LocaleContext';
import { useTheme } from '@/context/ThemeContext';
import { importOpml, type OpmlImportProgress } from '@/services/opml';

type ModalProps = {
  visible: boolean;
  importing: boolean;
  progress: OpmlImportProgress;
  message: string | null;
  onClose: () => void;
};

export function OpmlImportModal({
  visible,
  importing,
  progress,
  message,
  onClose,
}: ModalProps) {
  const { t } = useLocale();
  const { colors } = useTheme();

  if (!visible) return null;

  return (
    <Modal
      visible
      transparent
      animationType="fade"
      onRequestClose={importing ? undefined : onClose}
    >
      <Pressable
        style={styles.backdrop}
        onPress={importing ? undefined : onClose}
      >
        <Pressable
          style={[styles.card, { backgroundColor: colors.surface }]}
          onPress={(e) => e.stopPropagation()}
        >
          <Text style={[styles.headerTitle, { color: colors.text }]}>
            {importing ? t('opmlImporting') : t('opmlImport')}
          </Text>
          {importing ? (
            <View style={styles.progressBlock}>
              <ActivityIndicator color={colors.primary} />
              {progress.title ? (
                <Text
                  style={[styles.feedTitle, { color: colors.text }]}
                  numberOfLines={2}
                >
                  {progress.title}
                </Text>
              ) : null}
              {progress.total > 0 ? (
                <Text style={[styles.progressText, { color: colors.textSecondary }]}>
                  {t('opmlImportProgress', {
                    current: String(progress.current),
                    total: String(progress.total),
                  })}
                </Text>
              ) : null}
            </View>
          ) : (
            <>
              <Text style={[styles.message, { color: colors.text }]}>{message}</Text>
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
          )}
        </Pressable>
      </Pressable>
    </Modal>
  );
}

export function useOpmlImport(onFinished?: () => void | Promise<void>) {
  const db = useSQLiteContext();
  const { t } = useLocale();
  const [visible, setVisible] = useState(false);
  const [importing, setImporting] = useState(false);
  const [progress, setProgress] = useState<OpmlImportProgress>({
    current: 0,
    total: 0,
    title: '',
  });
  const [message, setMessage] = useState<string | null>(null);

  const startImport = useCallback(
    async (readXml: () => Promise<string>) => {
      setVisible(true);
      setImporting(true);
      setMessage(null);
      setProgress({ current: 0, total: 0, title: '' });
      try {
        const xml = await readXml();
        const { imported, failed } = await importOpml(db, xml, setProgress);
        setMessage(
          failed
            ? t('opmlImportPartial', { imported, failed })
            : t('opmlImported', { count: imported })
        );
        await onFinished?.();
      } catch {
        setMessage(t('opmlFailed'));
      } finally {
        setImporting(false);
      }
    },
    [db, onFinished, t]
  );

  const close = useCallback(() => {
    if (importing) return;
    setVisible(false);
  }, [importing]);

  return {
    startImport,
    modalProps: {
      visible,
      importing,
      progress,
      message,
      onClose: close,
    },
  };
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
  progressBlock: {
    alignItems: 'center',
    gap: 10,
    paddingVertical: 8,
  },
  feedTitle: {
    fontSize: 15,
    textAlign: 'center',
  },
  progressText: {
    fontSize: 14,
  },
  message: {
    fontSize: 15,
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
