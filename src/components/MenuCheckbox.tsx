import { StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '@/context/ThemeContext';

type Props = {
  checked: boolean;
};

export function MenuCheckbox({ checked }: Props) {
  const { colors, resolved } = useTheme();
  const dark = resolved === 'dark';
  const active = dark ? '#FFFFFF' : colors.primary;
  const checkColor = dark ? colors.surface : '#fff';

  return (
    <View
      style={[
        styles.checkbox,
        {
          borderColor: checked ? active : colors.textMuted,
          backgroundColor: checked ? active : 'transparent',
        },
      ]}
    >
      {checked ? <Ionicons name="checkmark" size={14} color={checkColor} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  checkbox: {
    width: 18,
    height: 18,
    borderRadius: 4,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
