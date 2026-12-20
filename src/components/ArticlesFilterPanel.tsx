import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { AppSwitch } from '@/components/AppSwitch';
import { useLocale } from '@/context/LocaleContext';
import { usePrefs, type SortOrder, type ViewMode } from '@/context/PrefsContext';
import { useTheme } from '@/context/ThemeContext';

export function ArticlesFilterPanel() {
  const { t } = useLocale();
  const { colors } = useTheme();
  const {
    viewMode,
    setViewMode,
    sortOrder,
    setSortOrder,
    groupByFeed,
    setGroupByFeed,
    detailedList,
    setDetailedList,
    markReadOnScroll,
    setMarkReadOnScroll,
  } = usePrefs();

  const viewTab = (
    mode: ViewMode,
    icon: keyof typeof Ionicons.glyphMap,
    label: string
  ) => {
    const active = viewMode === mode;
    return (
      <Pressable
        style={[styles.viewTab, active && styles.viewTabActive]}
        onPress={() => {
          setViewMode(mode);
        }}
      >
        <Ionicons name={icon} size={22} color={colors.panelText} />
        <Text style={[styles.viewLabel, { color: colors.panelText }]}>{label}</Text>
      </Pressable>
    );
  };

  const radio = (value: SortOrder, label: string) => {
    const selected = sortOrder === value;
    return (
      <Pressable style={styles.radioRow} onPress={() => setSortOrder(value)}>
        <View
          style={[
            styles.radioOuter,
            { borderColor: colors.panelText },
            selected && { backgroundColor: '#FFFFFF', borderColor: '#FFFFFF' },
          ]}
        />
        <Text style={[styles.panelText, { color: colors.panelText }]}>{label}</Text>
      </Pressable>
    );
  };

  const toggle = (
    icon: keyof typeof Ionicons.glyphMap,
    label: string,
    value: boolean,
    onChange: (next: boolean) => void
  ) => (
    <View style={styles.optionRow}>
      <Ionicons name={icon} size={18} color={colors.panelText} style={styles.rowIcon} />
      <Text style={[styles.panelText, { color: colors.panelText, flex: 1 }]}>{label}</Text>
      <AppSwitch value={value} onValueChange={onChange} />
    </View>
  );

  return (
    <View style={[styles.panel, { backgroundColor: colors.panel }]}>
      <View style={styles.viewRow}>
        {viewTab('list', 'list', t('viewList'))}
        {viewTab('grid', 'grid', t('viewGrid'))}
        {viewTab('cards', 'albums-outline', t('viewCards'))}
      </View>

      <View style={styles.optionRow}>
        <Ionicons name="swap-vertical" size={18} color={colors.panelText} style={styles.rowIcon} />
        <Text style={[styles.panelText, { color: colors.panelText }]}>{t('sortBy')}</Text>
        <View style={styles.radioGroup}>
          {radio('oldest', t('sortOldest'))}
          {radio('newest', t('sortNewest'))}
        </View>
      </View>

      {toggle('folder-outline', t('groupByFeed'), groupByFeed, setGroupByFeed)}
      {toggle('reader-outline', t('detailedList'), detailedList, setDetailedList)}
      {toggle(
        'checkmark-circle-outline',
        t('markReadOnScroll'),
        markReadOnScroll,
        setMarkReadOnScroll
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  panel: {
    paddingHorizontal: 12,
    paddingTop: 0,
    paddingBottom: 4,
  },
  viewRow: {
    flexDirection: 'row',
    marginHorizontal: -12,
  },
  viewTab: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.4)',
  },
  viewTabActive: {
    backgroundColor: 'rgba(0,0,0,0.22)',
    borderBottomColor: '#FFFFFF',
  },
  viewLabel: {
    marginTop: 4,
    fontSize: 13,
    fontWeight: '600',
  },
  optionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: 10,
  },
  radioGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    marginLeft: 'auto',
  },
  radioRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  radioOuter: {
    width: 16,
    height: 16,
    borderRadius: 8,
    borderWidth: 2,
  },
  rowIcon: {
    width: 22,
    marginRight: 8,
  },
  panelText: {
    fontSize: 14,
  },
});
