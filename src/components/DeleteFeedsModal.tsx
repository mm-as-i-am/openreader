import { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useLocale } from '@/context/LocaleContext';
import { useTheme } from '@/context/ThemeContext';

export type DeleteFeedsProgress = {
  title: string;
  current: number;
  total: number;
};

type ModalProps = {
  visible: boolean;
  progress: DeleteFeedsProgress;
};

export function DeleteFeedsModal({ visible, progress }: ModalProps) {
  const { t } = useLocale();
  const { colors } = useTheme();
  const bulk = progress.total > 1;

  if (!visible) return null;

  return (
    <Modal
      visible
      transparent
      animationType="fade"
      onRequestClose={() => undefined}
    >
      <Pressable style={styles.backdrop}>
        <Pressable
          style={[styles.card, { backgroundColor: colors.surface }]}
          onPress={(e) => e.stopPropagation()}
        >
          <Text style={[styles.headerTitle, { color: colors.text }]}>
            {bulk ? t('deleteFeedsRunning') : t('deleteFeedRunning')}
          </Text>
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
            {bulk ? (
              <Text style={[styles.progressText, { color: colors.textSecondary }]}>
                {t('opmlImportProgress', {
                  current: String(progress.current),
                  total: String(progress.total),
                })}
              </Text>
            ) : null}
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

export function useDeleteFeedsProgress() {
  const [visible, setVisible] = useState(false);
  const [progress, setProgress] = useState<DeleteFeedsProgress>({
    title: '',
    current: 0,
    total: 1,
  });

  const runDelete = useCallback(
    async (
      items: { id: number; title: string }[],
      work: (id: number) => Promise<void>
    ) => {
      if (items.length === 0) return;
      setVisible(true);
      setProgress({
        title: items[0]?.title ?? '',
        current: 1,
        total: items.length,
      });
      try {
        for (let i = 0; i < items.length; i++) {
          const item = items[i];
          setProgress({
            title: item.title,
            current: i + 1,
            total: items.length,
          });
          await work(item.id);
        }
      } finally {
        setVisible(false);
      }
    },
    []
  );

  return {
    runDelete,
    modalProps: { visible, progress },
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
});
