import { Pressable, StyleSheet } from 'react-native';
import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { Ionicons } from '@expo/vector-icons';
import { useLocale } from '@/context/LocaleContext';
import { usePrefs } from '@/context/PrefsContext';
import { useTheme } from '@/context/ThemeContext';
import { findAutomationByQuery } from '@/db/automations';

type Props = {
  query: string;
};

const FAB = 56;
const FAB_BOTTOM = 35;
const FAB_EDGE = 30;
const GAP = 12;

export function AutomationCreateFab({ query }: Props) {
  const db = useSQLiteContext();
  const { t } = useLocale();
  const { colors } = useTheme();
  const { markReadFabSide } = usePrefs();
  const left = markReadFabSide === 'left';
  const stacked = markReadFabSide !== 'hidden';

  return (
    <Pressable
      onPress={() => {
        void (async () => {
          const match = await findAutomationByQuery(db, query);
          if (match) {
            router.push({ pathname: '/automations', params: { id: String(match.id) } });
            return;
          }
          router.push({ pathname: '/automations', params: { q: query } });
        })();
      }}
      accessibilityRole="button"
      accessibilityLabel={t('addAutomation')}
      style={[
        styles.fab,
        { backgroundColor: colors.fab },
        left ? styles.left : styles.right,
        { bottom: stacked ? FAB_BOTTOM + FAB + GAP : FAB_BOTTOM },
      ]}
    >
      <Ionicons name="flash-outline" size={28} color={colors.fabIcon} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  fab: {
    position: 'absolute',
    width: FAB,
    height: FAB,
    borderRadius: FAB / 2,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 4,
    shadowColor: '#000',
    shadowOpacity: 0.2,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 2 },
  },
  right: {
    right: FAB_EDGE,
  },
  left: {
    left: FAB_EDGE,
  },
});
