import { useEffect } from 'react';
import { Pressable, StyleSheet } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '@/context/ThemeContext';

type Props = {
  value: boolean;
  onValueChange: (next: boolean) => void;
  /** `appBar` = translucent white on dark chrome; `surface` = readable on light rows. */
  variant?: 'appBar' | 'surface';
  size?: 'default' | 'settings';
  disabled?: boolean;
};

const SIZES = {
  default: { trackW: 34, trackH: 20, thumb: 16 },
  settings: { trackW: 42, trackH: 24, thumb: 20 },
} as const;

export function AppSwitch({
  value,
  onValueChange,
  variant = 'appBar',
  size = 'default',
  disabled = false,
}: Props) {
  const { colors, resolved } = useTheme();
  const onSurface = variant === 'surface';
  const dark = resolved === 'dark';
  const { trackW, trackH, thumb } = SIZES[size];
  const inset = 2;
  const onX = trackW - thumb - inset;
  const offX = inset;
  const thumbX = useSharedValue(value ? onX : offX);

  useEffect(() => {
    thumbX.value = withTiming(value ? onX : offX, { duration: 180 });
  }, [value, onX, offX, thumbX]);

  const trackColor = value
    ? onSurface
      ? dark
        ? colors.primary
        : colors.appBar
      : dark
        ? 'rgba(144,202,249,0.45)'
        : 'rgba(0,0,0,0.22)'
    : onSurface
      ? colors.border
      : 'rgba(255,255,255,0.22)';

  const thumbColor = value
    ? '#fff'
    : onSurface
      ? colors.textMuted
      : 'rgba(255,255,255,0.4)';

  const thumbStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: thumbX.value }],
  }));

  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityState={{ checked: value, disabled }}
      disabled={disabled}
      onPress={() => onValueChange(!value)}
      style={[styles.hit, disabled ? styles.disabled : null]}
      hitSlop={8}
    >
      <Animated.View
        style={[
          styles.track,
          {
            width: trackW,
            height: trackH,
            borderRadius: trackH / 2,
            backgroundColor: trackColor,
          },
        ]}
      >
        <Animated.View
          style={[
            styles.thumb,
            thumbStyle,
            {
              width: thumb,
              height: thumb,
              borderRadius: thumb / 2,
              backgroundColor: thumbColor,
              top: (trackH - thumb) / 2,
            },
          ]}
        >
          {value ? (
            <Ionicons
              name="checkmark"
              size={size === 'settings' ? 14 : 12}
              color={dark ? colors.primaryDark : colors.primary}
            />
          ) : null}
        </Animated.View>
      </Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  hit: {
    marginRight: 4,
    justifyContent: 'center',
    alignItems: 'center',
  },
  disabled: {
    opacity: 0.45,
  },
  track: {
    justifyContent: 'center',
    overflow: 'hidden',
  },
  thumb: {
    position: 'absolute',
    left: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
