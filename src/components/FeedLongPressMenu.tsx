import { Modal, Pressable, StyleSheet, Text } from 'react-native';
import { useLocale } from '@/context/LocaleContext';
import { useTheme } from '@/context/ThemeContext';
import type { Feed } from '@/db/types';

type Props = {
  feed: Feed | null;
  /** True when the feed has at least one read article (for mark-unread). */
  hasReadArticles: boolean;
  onClose: () => void;
  onEdit: (feed: Feed) => void;
  onMarkRead: (feed: Feed) => void;
  onMarkUnread: (feed: Feed) => void;
};

export function FeedLongPressMenu({
  feed,
  hasReadArticles,
  onClose,
  onEdit,
  onMarkRead,
  onMarkUnread,
}: Props) {
  const { t } = useLocale();
  const { colors } = useTheme();
  const visible = feed != null;
  const canMarkRead = (feed?.unread_count ?? 0) > 0;
  // Enable mark-unread when there are read articles; gray out when none (all unread / empty).
  const canMarkUnread = hasReadArticles;

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable
          style={[styles.sheet, { backgroundColor: colors.surface }]}
          onPress={(e) => e.stopPropagation()}
        >
          {feed ? (
            <Text style={[styles.title, { color: colors.textSecondary }]} numberOfLines={1}>
              {feed.title}
            </Text>
          ) : null}

          <Pressable
            style={styles.row}
            onPress={() => {
              if (!feed) return;
              onClose();
              onEdit(feed);
            }}
          >
            <Text style={[styles.label, { color: colors.text }]}>{t('editFeed')}</Text>
          </Pressable>

          <Pressable
            style={styles.row}
            disabled={!canMarkRead}
            onPress={() => {
              if (!feed || !canMarkRead) return;
              onClose();
              onMarkRead(feed);
            }}
          >
            <Text
              style={[
                styles.label,
                { color: canMarkRead ? colors.text : colors.textMuted },
              ]}
            >
              {t('markFeedRead')}
            </Text>
          </Pressable>

          <Pressable
            style={styles.row}
            disabled={!canMarkUnread}
            onPress={() => {
              if (!feed || !canMarkUnread) return;
              onClose();
              onMarkUnread(feed);
            }}
          >
            <Text
              style={[
                styles.label,
                { color: canMarkUnread ? colors.text : colors.textMuted },
              ]}
            >
              {t('markFeedUnread')}
            </Text>
          </Pressable>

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
    padding: 32,
  },
  sheet: {
    borderRadius: 8,
    paddingVertical: 8,
    overflow: 'hidden',
    maxWidth: 420,
    width: '100%',
    alignSelf: 'center',
  },
  title: {
    fontSize: 13,
    paddingHorizontal: 20,
    paddingVertical: 10,
  },
  row: {
    paddingHorizontal: 20,
    paddingVertical: 14,
  },
  label: {
    fontSize: 16,
  },
});
