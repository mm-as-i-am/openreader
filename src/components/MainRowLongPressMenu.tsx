import { Modal, Pressable, StyleSheet, Text } from 'react-native';
import { useLocale } from '@/context/LocaleContext';
import { useTheme } from '@/context/ThemeContext';

type Props = {
  visible: boolean;
  title: string;
  showEdit?: boolean;
  hideLabel?: string;
  markReadLabel?: string;
  showMarkUnread?: boolean;
  canMarkRead: boolean;
  canMarkUnread: boolean;
  onClose: () => void;
  onEdit?: () => void;
  onHide?: () => void;
  onMarkRead: () => void;
  onMarkUnread: () => void;
};

export function MainRowLongPressMenu({
  visible,
  title,
  showEdit = false,
  hideLabel,
  markReadLabel,
  showMarkUnread = true,
  canMarkRead,
  canMarkUnread,
  onClose,
  onEdit,
  onHide,
  onMarkRead,
  onMarkUnread,
}: Props) {
  const { t } = useLocale();
  const { colors } = useTheme();

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable
          style={[styles.sheet, { backgroundColor: colors.surface }]}
          onPress={(e) => e.stopPropagation()}
        >
          {title ? (
            <Text style={[styles.title, { color: colors.textSecondary }]} numberOfLines={1}>
              {title}
            </Text>
          ) : null}

          {showEdit ? (
            <Pressable
              style={styles.row}
              onPress={() => {
                onClose();
                onEdit?.();
              }}
            >
              <Text style={[styles.label, { color: colors.text }]}>{t('editTag')}</Text>
            </Pressable>
          ) : null}

          {hideLabel ? (
            <Pressable
              style={styles.row}
              onPress={() => {
                onClose();
                onHide?.();
              }}
            >
              <Text style={[styles.label, { color: colors.text }]}>{hideLabel}</Text>
            </Pressable>
          ) : null}

          <Pressable
            style={styles.row}
            disabled={!canMarkRead}
            onPress={() => {
              if (!canMarkRead) return;
              onClose();
              onMarkRead();
            }}
          >
            <Text
              style={[
                styles.label,
                { color: canMarkRead ? colors.text : colors.textMuted },
              ]}
            >
              {markReadLabel ?? t('markFeedRead')}
            </Text>
          </Pressable>

          {showMarkUnread ? (
            <Pressable
              style={styles.row}
              disabled={!canMarkUnread}
              onPress={() => {
                if (!canMarkUnread) return;
                onClose();
                onMarkUnread();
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
          ) : null}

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
