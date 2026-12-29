import { useCallback } from 'react';
import { StyleSheet, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { useLocale } from '@/context/LocaleContext';
import { usePrefs } from '@/context/PrefsContext';
import { useTheme } from '@/context/ThemeContext';
import {
  hapticMarkReadClick,
  hapticMarkReadDrop,
  hapticMarkReadOverTarget,
} from '@/utils/haptics';

type Props = {
  onMarkAllRead: () => void;
};

const FAB = 56;
const TARGET = 60;
/** Empty space between the two circles; 20% more than the previous 65px gap. */
const GAP = 78;
/** Center-to-center distance so the gap stays between the circle edges. */
const TARGET_OFFSET = FAB / 2 + GAP + TARGET / 2;
const HIT = 44;
const FAB_BOTTOM = 35;
const FAB_EDGE = 30;
const TARGET_INSET = FAB_EDGE + FAB / 2 + TARGET_OFFSET - TARGET / 2;
const TARGET_BOTTOM = FAB_BOTTOM - (TARGET - FAB) / 2;
const DOT_PAD = 28;
const DOT_BOX = FAB + DOT_PAD * 2;
const ORBIT_BASE = FAB / 2 + 14;
const TARGET_BLUE = '#1976D2';

export function MarkReadFab({ onMarkAllRead }: Props) {
  const { colors } = useTheme();
  const { t } = useLocale();
  const { markReadFabSide } = usePrefs();
  const left = markReadFabSide === 'left';
  const pressed = useSharedValue(0);
  const active = useSharedValue(0);
  const pulse = useSharedValue(1);
  const tx = useSharedValue(0);
  const ty = useSharedValue(0);
  const overTarget = useSharedValue(0);

  const reset = useCallback(() => {
    'worklet';
    pressed.set(withTiming(0));
    active.set(withTiming(0));
    pulse.set(withTiming(1));
    tx.set(withSpring(0));
    ty.set(withSpring(0));
    overTarget.set(0);
  }, [active, overTarget, pressed, pulse, tx, ty]);

  const fire = useCallback(() => {
    onMarkAllRead();
  }, [onMarkAllRead]);

  const gesture = Gesture.Pan()
    .onBegin(() => {
      pressed.set(1);
      runOnJS(hapticMarkReadClick)();
    })
    .onStart(() => {
      active.set(withTiming(1));
      pulse.set(
        withRepeat(withTiming(1.18, { duration: 450 }), -1, true)
      );
      tx.set(0);
      ty.set(0);
    })
    .onUpdate((e) => {
      tx.set(e.translationX);
      ty.set(e.translationY);
      const targetX = left ? TARGET_OFFSET : -TARGET_OFFSET;
      const dx = e.translationX - targetX;
      const dy = e.translationY;
      const over = Math.hypot(dx, dy) < HIT ? 1 : 0;
      if (over && !overTarget.get()) {
        runOnJS(hapticMarkReadOverTarget)();
      }
      overTarget.set(over);
    })
    .onEnd(() => {
      runOnJS(hapticMarkReadDrop)();
      if (overTarget.get()) {
        runOnJS(fire)();
      }
      reset();
    })
    .onFinalize(() => {
      reset();
    });

  const homeStyle = useAnimatedStyle(() => ({
    opacity: 1 - active.get(),
    transform: [{ scale: 1 - active.get() * 0.15 }],
  }));

  const dragStyle = useAnimatedStyle(() => ({
    opacity: active.get(),
    transform: [{ translateX: tx.get() }, { translateY: ty.get() }],
  }));

  const targetStyle = useAnimatedStyle(() => ({
    opacity: pressed.get(),
    transform: [{ scale: 1 + overTarget.get() * 0.12 }],
  }));

  const dotsStyle = useAnimatedStyle(() => ({
    opacity: active.get() * 0.95,
    transform: [
      { translateX: tx.get() },
      { translateY: ty.get() },
      { scale: pulse.get() },
    ],
  }));

  if (markReadFabSide === 'hidden') {
    return null;
  }

  return (
    <View
      style={[styles.wrap, left ? styles.wrapLeft : styles.wrapRight]}
      pointerEvents="box-none"
    >
      <Animated.View
        style={[
          styles.targetWrap,
          left ? styles.targetLeft : styles.targetRight,
          targetStyle,
        ]}
        pointerEvents="none"
      >
        <View style={styles.target}>
          <Ionicons name="checkmark-done" size={30} color="#fff" />
        </View>
      </Animated.View>

      <GestureDetector gesture={gesture}>
        <Animated.View
          accessibilityLabel={t('markAllReadHint')}
          style={[styles.home, left ? styles.homeLeft : styles.homeRight, homeStyle]}
        >
          <View style={[styles.fab, { backgroundColor: colors.fab }]}>
            <Ionicons name="checkmark" size={28} color={colors.fabIcon} />
          </View>
        </Animated.View>
      </GestureDetector>

      <Animated.View
        style={[styles.dragGhost, left ? styles.homeLeft : styles.homeRight, dragStyle]}
        pointerEvents="none"
      >
        <View style={[styles.fab, { backgroundColor: colors.fab }]}>
          <Ionicons name="checkmark" size={28} color={colors.fabIcon} />
        </View>
      </Animated.View>

      <Animated.View
        style={[styles.dotsWrap, left ? styles.dotsLeft : styles.dotsRight, dotsStyle]}
        pointerEvents="none"
      >
        {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => {
          const angle = (i / 8) * Math.PI * 2;
          const r = ORBIT_BASE + (i % 3) * 4;
          const size = 6 + (i % 3);
          return (
            <View
              key={i}
              style={[
                styles.dot,
                {
                  width: size,
                  height: size,
                  borderRadius: size / 2,
                  backgroundColor: colors.primary,
                  left: DOT_BOX / 2 + Math.cos(angle) * r - size / 2,
                  top: DOT_BOX / 2 + Math.sin(angle) * r - size / 2,
                },
              ]}
            />
          );
        })}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  // Insets stay >= 0 so the layout box never grows the page (web scroll).
  wrap: {
    position: 'absolute',
    bottom: 0,
    width: TARGET_INSET + TARGET,
    height: FAB_BOTTOM + TARGET + DOT_PAD,
    overflow: 'visible',
  },
  wrapRight: {
    right: 0,
  },
  wrapLeft: {
    left: 0,
  },
  home: {
    position: 'absolute',
    bottom: FAB_BOTTOM,
  },
  homeRight: {
    right: FAB_EDGE,
  },
  homeLeft: {
    left: FAB_EDGE,
  },
  dragGhost: {
    position: 'absolute',
    bottom: FAB_BOTTOM,
  },
  targetWrap: {
    position: 'absolute',
    bottom: TARGET_BOTTOM,
  },
  targetRight: {
    right: TARGET_INSET,
  },
  targetLeft: {
    left: TARGET_INSET,
  },
  dotsWrap: {
    position: 'absolute',
    bottom: FAB_BOTTOM - DOT_PAD,
    width: DOT_BOX,
    height: DOT_BOX,
    zIndex: 10,
  },
  dotsLeft: {
    left: FAB_EDGE - DOT_PAD,
  },
  dotsRight: {
    right: FAB_EDGE - DOT_PAD,
  },
  dot: {
    position: 'absolute',
  },
  fab: {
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
  target: {
    width: TARGET,
    height: TARGET,
    borderRadius: TARGET / 2,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: TARGET_BLUE,
    elevation: 4,
    shadowColor: '#000',
    shadowOpacity: 0.2,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 2 },
  },
});
