import { Modal, Pressable, StyleSheet, Text } from 'react-native';
import { MenuCheckbox } from '@/components/MenuCheckbox';
import { useLocale } from '@/context/LocaleContext';
import { usePrefs } from '@/context/PrefsContext';
import { useTheme } from '@/context/ThemeContext';

type Props = {
  visible: boolean;
  onClose: () => void;
};

export function HeaderItemsModal({ visible, onClose }: Props) {
  const { t } = useLocale();
  const { colors } = useTheme();
  const {
    headerShowUnreadOnly,
    setHeaderShowUnreadOnly,
    headerShowRefresh,
    setHeaderShowRefresh,
    headerShowSearch,
    setHeaderShowSearch,
    headerShowOpenInBrowser,
    setHeaderShowOpenInBrowser,
  } = usePrefs();

  const row = (label: string, checked: boolean, onToggle: () => void) => (
    <Pressable style={styles.row} onPress={onToggle}>
      <Text style={[styles.label, { color: colors.text }]}>{label}</Text>
      <MenuCheckbox checked={checked} />
    </Pressable>
  );

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable
          style={[styles.card, { backgroundColor: colors.surface }]}
          onPress={(e) => e.stopPropagation()}
        >
          <Text style={[styles.title, { color: colors.text }]}>{t('headerItems')}</Text>
          {row(t('hideReadArticles'), headerShowUnreadOnly, () =>
            setHeaderShowUnreadOnly(!headerShowUnreadOnly)
          )}
          {row(t('refreshFeed'), headerShowRefresh, () =>
            setHeaderShowRefresh(!headerShowRefresh)
          )}
          {row(t('searchFeed'), headerShowSearch, () =>
            setHeaderShowSearch(!headerShowSearch)
          )}
          {row(t('openFeedInBrowser'), headerShowOpenInBrowser, () =>
            setHeaderShowOpenInBrowser(!headerShowOpenInBrowser)
          )}
          <Pressable onPress={onClose} style={styles.doneBtn} hitSlop={8}>
            <Text style={[styles.doneLabel, { color: colors.primary }]}>
              {t('done').toUpperCase()}
            </Text>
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
    padding: 24,
  },
  card: {
    borderRadius: 4,
    paddingTop: 20,
    paddingBottom: 12,
    maxWidth: 420,
    width: '100%',
    alignSelf: 'center',
  },
  title: {
    fontSize: 17,
    fontWeight: '600',
    paddingHorizontal: 20,
    marginBottom: 8,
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
    flexShrink: 1,
    fontSize: 15,
  },
  doneBtn: {
    alignSelf: 'flex-end',
    paddingHorizontal: 20,
    paddingVertical: 10,
  },
  doneLabel: {
    fontSize: 14,
    letterSpacing: 0.3,
    fontWeight: '700',
  },
});
