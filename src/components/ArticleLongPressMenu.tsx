import { Modal, Pressable, StyleSheet, Text } from 'react-native';
import { useLocale } from '@/context/LocaleContext';
import { useTheme } from '@/context/ThemeContext';
import type { ItemListRow } from '@/db/types';
import { decodeHtmlEntities } from '@/utils/text';

type Props = {
  item: ItemListRow | null;
  onClose: () => void;
  onToggleStar: (item: ItemListRow) => void;
  onReadAloud: (item: ItemListRow) => void;
  onToggleRead: (item: ItemListRow) => void;
  onShare: (item: ItemListRow) => void;
};

export function ArticleLongPressMenu({
  item,
  onClose,
  onToggleStar,
  onReadAloud,
  onToggleRead,
  onShare,
}: Props) {
  const { t } = useLocale();
  const { colors } = useTheme();
  const visible = item != null;
  const starred = Boolean(item?.is_starred);
  const read = Boolean(item?.is_read);

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable
          style={[styles.sheet, { backgroundColor: colors.surface }]}
          onPress={(e) => e.stopPropagation()}
        >
          {item ? (
            <Text style={[styles.title, { color: colors.textSecondary }]} numberOfLines={2}>
              {decodeHtmlEntities(item.title)}
            </Text>
          ) : null}

          <Pressable
            style={styles.row}
            onPress={() => {
              if (!item) return;
              onClose();
              onToggleStar(item);
            }}
          >
            <Text style={[styles.label, { color: colors.text }]}>
              {starred ? t('unstar') : t('star')}
            </Text>
          </Pressable>

          <Pressable
            style={styles.row}
            onPress={() => {
              if (!item) return;
              onClose();
              onReadAloud(item);
            }}
          >
            <Text style={[styles.label, { color: colors.text }]}>{t('readAloud')}</Text>
          </Pressable>

          <Pressable
            style={styles.row}
            onPress={() => {
              if (!item) return;
              onClose();
              onToggleRead(item);
            }}
          >
            <Text style={[styles.label, { color: colors.text }]}>
              {read ? t('markFeedUnread') : t('markFeedRead')}
            </Text>
          </Pressable>

          <Pressable
            style={styles.row}
            onPress={() => {
              if (!item) return;
              onClose();
              onShare(item);
            }}
          >
            <Text style={[styles.label, { color: colors.text }]}>{t('share')}</Text>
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
