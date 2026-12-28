import { useEffect } from 'react';
import { Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { AppTextInput } from '@/components/AppTextInput';
import { useLocale } from '@/context/LocaleContext';
import { useTheme } from '@/context/ThemeContext';

type Props = {
  value: string;
  onChangeText: (text: string) => void;
  onClose: () => void;
  onSubmit: () => void;
  placeholder?: string;
};

export function SearchHeader({
  value,
  onChangeText,
  onClose,
  onSubmit,
  placeholder,
}: Props) {
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const { t } = useLocale();
  const { width } = useWindowDimensions();
  const progress = useSharedValue(0);

  useEffect(() => {
    progress.value = 0;
    progress.value = withTiming(1, {
      duration: 280,
      easing: Easing.out(Easing.cubic),
    });
  }, [progress]);

  const slideStyle = useAnimatedStyle(() => ({
    opacity: progress.value,
    transform: [{ translateX: (1 - progress.value) * -Math.min(width, 420) }],
  }));

  return (
    <View
      style={{
        paddingTop: insets.top,
        backgroundColor: colors.appBar,
      }}
    >
      <Animated.View
        style={[styles.row, slideStyle, { backgroundColor: colors.surface }]}
      >
        <Pressable onPress={onClose} style={styles.iconBtn} hitSlop={8}>
          <Ionicons name="arrow-back" size={24} color={colors.textSecondary} />
        </Pressable>
        <AppTextInput
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder ?? t('searchPlaceholder')}
          placeholderTextColor={colors.textMuted}
          style={[styles.input, { color: colors.text }]}
          autoFocus
          returnKeyType="search"
          onSubmitEditing={onSubmit}
        />
        <Pressable onPress={onSubmit} style={styles.iconBtn} hitSlop={8}>
          <Ionicons name="search" size={22} color={colors.textSecondary} />
        </Pressable>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 52,
    paddingHorizontal: 4,
  },
  iconBtn: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  input: {
    flex: 1,
    fontSize: 17,
    fontWeight: '400',
    paddingVertical: 8,
  },
});
