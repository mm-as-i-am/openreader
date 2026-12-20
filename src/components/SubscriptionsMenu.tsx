import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useLocale } from '@/context/LocaleContext';
import { useTheme } from '@/context/ThemeContext';

type Props = {
  visible: boolean;
  onClose: () => void;
  paneWidthPercent?: number;
};

type MenuItem = {
  key: string;
  icon: keyof typeof Ionicons.glyphMap;
  iconColor: string;
  labelKey: 'manageSources' | 'starredArticles' | 'tags' | 'automations';
  onPress: () => void;
};

export function SubscriptionsMenu({ visible, onClose, paneWidthPercent }: Props) {
  const { t } = useLocale();
  const { colors } = useTheme();

  if (!visible) return null;

  const items: MenuItem[] = [
    {
      key: 'manage',
      icon: 'folder-open',
      iconColor: '#FF9800',
      labelKey: 'manageSources',
      onPress: () => {
        onClose();
        router.push('/manage-sources');
      },
    },
    {
      key: 'starred',
      icon: 'star',
      iconColor: '#212121',
      labelKey: 'starredArticles',
      onPress: () => {
        onClose();
        router.push({ pathname: '/articles', params: { starred: '1' } });
      },
    },
    {
      key: 'tags',
      icon: 'pricetag',
      iconColor: '#212121',
      labelKey: 'tags',
      onPress: () => {
        onClose();
        router.push('/tags');
      },
    },
    {
      key: 'automations',
      icon: 'flash-outline',
      iconColor: '#212121',
      labelKey: 'automations',
      onPress: () => {
        onClose();
        router.push('/automations');
      },
    },
  ];

  return (
    <Pressable style={styles.scrim} onPress={onClose}>
      <Pressable
        style={[
          styles.panel,
          { backgroundColor: colors.surface },
          paneWidthPercent != null
            ? { width: `${paneWidthPercent}%`, maxWidth: `${paneWidthPercent}%` }
            : null,
        ]}
        onPress={(e) => e.stopPropagation()}
      >
        <View style={[styles.header, { backgroundColor: colors.section }]}>
          <Pressable style={styles.headerTitleRow} onPress={onClose}>
            <Text style={[styles.headerTitle, { color: colors.textSecondary }]}>
              {t('subscriptions')}
            </Text>
            <Ionicons name="caret-down" size={11} color={colors.textSecondary} />
          </Pressable>
          <View style={[styles.headerDivider, { backgroundColor: colors.border }]} />
          <Pressable
            onPress={() => {
              onClose();
              router.push('/add');
            }}
            style={styles.addBtn}
            hitSlop={6}
          >
            <Ionicons name="add" size={22} color={colors.textSecondary} />
          </Pressable>
        </View>

        {items.map((item) => (
          <Pressable
            key={item.key}
            style={[
              styles.row,
              { backgroundColor: colors.surface, borderBottomColor: colors.border },
            ]}
            onPress={item.onPress}
          >
            <Ionicons name={item.icon} size={22} color={item.iconColor} style={styles.icon} />
            <Text style={[styles.label, { color: colors.text }]}>{t(item.labelKey)}</Text>
          </Pressable>
        ))}
        <Pressable style={styles.filler} onPress={onClose} />
      </Pressable>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  scrim: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    zIndex: 20,
    elevation: 20,
  },
  panel: {
    flex: 1,
  },
  filler: {
    flex: 1,
  },
  header: {
    paddingLeft: 16,
    paddingRight: 4,
    paddingVertical: 3,
    minHeight: 36,
    flexDirection: 'row',
    alignItems: 'center',
  },
  headerTitleRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  headerTitle: {
    fontSize: 14,
    fontWeight: '400',
  },
  headerDivider: {
    width: StyleSheet.hairlineWidth,
    alignSelf: 'stretch',
    marginVertical: 6,
  },
  addBtn: {
    width: 40,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  icon: {
    width: 28,
    marginRight: 12,
  },
  label: {
    fontSize: 16,
  },
});
