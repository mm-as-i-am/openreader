import { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { AppSwitch } from '@/components/AppSwitch';
import { useTheme } from '@/context/ThemeContext';

export function SettingsGroupRow({
  icon,
  title,
  onPress,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  onPress: () => void;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      style={[styles.row, { backgroundColor: colors.surface, borderBottomColor: colors.border }]}
      onPress={onPress}
    >
      <View style={styles.iconWrap}>
        <Ionicons name={icon} size={22} color={colors.primary} />
      </View>
      <Text style={[styles.rowTitle, { color: colors.text, flex: 1 }]}>{title}</Text>
      <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
    </Pressable>
  );
}

export function SettingsNavRow({
  title,
  hint,
  value,
  onPress,
  disabled,
}: {
  title: string;
  hint?: string;
  value?: string;
  onPress: () => void;
  disabled?: boolean;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      style={[
        styles.row,
        { backgroundColor: colors.surface, borderBottomColor: colors.border },
        disabled && styles.disabled,
      ]}
      onPress={onPress}
      disabled={disabled}
    >
      <View style={styles.navText}>
        <Text style={[styles.rowTitle, { color: disabled ? colors.textMuted : colors.text }]}>
          {title}
        </Text>
        {hint ? (
          <Text style={[styles.navHint, { color: colors.textMuted }]}>{hint}</Text>
        ) : null}
      </View>
      {value ? (
        <Text style={[styles.navValue, { color: colors.textSecondary }]} numberOfLines={1}>
          {value}
        </Text>
      ) : null}
      <Ionicons
        name="chevron-forward"
        size={18}
        color={disabled ? colors.border : colors.textMuted}
      />
    </Pressable>
  );
}

export function SettingsSwitchRow({
  title,
  hint,
  warning,
  value,
  onValueChange,
  disabled,
}: {
  title: string;
  hint?: string;
  warning?: string;
  value: boolean;
  onValueChange: (next: boolean) => void;
  disabled?: boolean;
}) {
  const { colors } = useTheme();
  return (
    <View
      style={[styles.row, { backgroundColor: colors.surface, borderBottomColor: colors.border }]}
    >
      <View style={styles.navText}>
        <Text style={[styles.rowTitle, { color: disabled ? colors.textMuted : colors.text }]}>
          {title}
        </Text>
        {hint ? (
          <Text style={[styles.navHint, { color: colors.textMuted }]}>{hint}</Text>
        ) : null}
        {warning ? (
          <Text style={[styles.navHint, { color: colors.danger }]}>{warning}</Text>
        ) : null}
      </View>
      <AppSwitch
        value={value}
        onValueChange={onValueChange}
        variant="surface"
        size="settings"
        disabled={disabled}
      />
    </View>
  );
}

export function SettingsScreenBody({ children }: { children: ReactNode }) {
  const { colors } = useTheme();
  return <View style={[styles.body, { backgroundColor: colors.surface }]}>{children}</View>;
}

/** Surface panel around settings rows only (not AppBar). */
export function SettingsItems({ children }: { children: ReactNode }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.items, { backgroundColor: colors.surface }]}>{children}</View>
  );
}

const styles = StyleSheet.create({
  body: { flex: 1 },
  items: {
    paddingHorizontal: 14,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 60,
    paddingHorizontal: 4,
    paddingVertical: 7,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 14,
  },
  iconWrap: {
    width: 40,
    height: 40,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowTitle: {
    fontSize: 16,
    fontWeight: '400',
  },
  navText: { flex: 1 },
  navHint: { fontSize: 12, marginTop: 2 },
  navValue: { fontSize: 14, maxWidth: '40%', textAlign: 'right' },
  disabled: { opacity: 0.55 },
});
