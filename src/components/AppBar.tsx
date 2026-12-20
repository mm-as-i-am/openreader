import { ReactNode, useEffect } from 'react';
import {
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
  type TextStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '@/context/ThemeContext';

type Props = {
  title: string;
  subtitle?: string | null;
  leftIcon?: keyof typeof Ionicons.glyphMap;
  onLeftPress?: () => void;
  onTitlePress?: () => void;
  titleCaret?: boolean;
  titleStyle?: TextStyle;
  left?: ReactNode;
  right?: ReactNode;
};

export function AppBar({
  title,
  subtitle,
  leftIcon = 'menu',
  onLeftPress,
  onTitlePress,
  titleCaret,
  titleStyle,
  left,
  right,
}: Props) {
  const insets = useSafeAreaInsets();
  const { colors, resolved } = useTheme();
  const dark = resolved === 'dark';

  const caret = titleCaret ? (
    <Ionicons name="caret-down" size={12} color={colors.appBarText} style={styles.caret} />
  ) : null;

  const titleInner = (
    <View style={styles.titleBlock}>
      <View style={styles.titleLine}>
        <Text
          style={[styles.title, { color: colors.appBarText }, titleStyle]}
          numberOfLines={1}
        >
          {title || ' '}
        </Text>
        {caret}
      </View>
      {subtitle ? (
        <Text
          pointerEvents="none"
          style={[
            styles.subtitle,
            Platform.OS === 'android' && styles.subtitleAndroid,
            { color: colors.appBarText },
          ]}
          numberOfLines={1}
          maxFontSizeMultiplier={1.1}
        >
          {subtitle}
        </Text>
      ) : null}
    </View>
  );

  return (
    <View
      style={[
        styles.wrap,
        { paddingTop: insets.top, backgroundColor: colors.appBar },
        dark && {
          borderBottomWidth: 1,
          borderBottomColor: 'rgba(255,255,255,0.2)',
        },
      ]}
    >
      <View style={styles.row}>
        {left ?? (
          <Pressable onPress={onLeftPress} style={styles.iconBtn} hitSlop={8}>
            <Ionicons name={leftIcon} size={24} color={colors.appBarText} />
          </Pressable>
        )}
        {onTitlePress ? (
          <Pressable style={styles.titleWrap} onPress={onTitlePress}>
            {titleInner}
          </Pressable>
        ) : (
          <View style={styles.titleWrap}>{titleInner}</View>
        )}
        <View style={styles.right}>{right}</View>
      </View>
    </View>
  );
}

export function AppBarIconButton({
  name,
  onPress,
  disabled,
  spinning,
  accessibilityLabel,
}: {
  name: keyof typeof Ionicons.glyphMap;
  onPress?: () => void;
  disabled?: boolean;
  spinning?: boolean;
  accessibilityLabel?: string;
}) {
  const { colors } = useTheme();
  const rotation = useSharedValue(0);

  useEffect(() => {
    if (spinning) {
      rotation.value = 0;
      rotation.value = withRepeat(
        withTiming(360, { duration: 900, easing: Easing.linear }),
        -1,
        false
      );
    } else {
      rotation.value = withTiming(0, { duration: 150 });
    }
  }, [spinning, rotation]);

  const spinStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${rotation.value}deg` }],
  }));

  return (
    <Pressable
      onPress={onPress}
      style={styles.iconBtn}
      hitSlop={8}
      disabled={disabled || spinning}
      accessibilityLabel={accessibilityLabel}
    >
      <Animated.View style={spinStyle}>
        <Ionicons
          name={name}
          size={22}
          color={colors.appBarText}
          style={disabled || spinning ? { opacity: 0.35 } : undefined}
        />
      </Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrap: {},
  row: {
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 4,
  },
  iconBtn: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleWrap: {
    flex: 1,
    marginLeft: 4,
    paddingRight: 10,
    alignSelf: 'stretch',
    justifyContent: 'center',
  },
  titleBlock: {
    flex: 1,
    justifyContent: 'center',
    position: 'relative',
    alignSelf: 'stretch',
  },
  titleLine: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  title: {
    flexShrink: 1,
    fontSize: 17,
    fontWeight: '400',
  },
  subtitle: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 4,
    fontSize: 12,
    opacity: 0.9,
  },
  subtitleAndroid: {
    fontSize: 11,
    bottom: 2,
  },
  caret: {
    marginLeft: 4,
  },
  right: {
    flexDirection: 'row',
    alignItems: 'center',
  },
});
