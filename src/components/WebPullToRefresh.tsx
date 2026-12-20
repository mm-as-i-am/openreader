import {
  Children,
  cloneElement,
  isValidElement,
  useCallback,
  useEffect,
  type ReactElement,
} from 'react';
import {
  ActivityIndicator,
  StyleSheet,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';
import { colors } from '@/theme/colors';

type Props = {
  refreshing: boolean;
  onRefresh: () => void;
  children: ReactElement<{
    onScroll?: (event: NativeSyntheticEvent<NativeScrollEvent>) => void;
    scrollEventThrottle?: number;
  }>;
};

const THRESHOLD = 64;
const MAX_PULL = 112;
const ACTIVATE_DY = 12;

export function WebPullToRefresh({ refreshing, onRefresh, children }: Props) {
  const pull = useSharedValue(0);
  const scrollY = useSharedValue(0);
  const touchStartY = useSharedValue(0);
  const refreshingSv = useSharedValue(false);

  useEffect(() => {
    refreshingSv.value = refreshing;
    if (refreshing) {
      pull.value = withSpring(56, { damping: 18, stiffness: 200 });
    } else {
      pull.value = withSpring(0, { damping: 18, stiffness: 200 });
    }
  }, [refreshing, pull, refreshingSv]);

  const triggerRefresh = useCallback(() => {
    onRefresh();
  }, [onRefresh]);

  const pan = Gesture.Pan()
    .manualActivation(true)
    .onTouchesDown((event) => {
      touchStartY.value = event.allTouches[0]?.y ?? 0;
    })
    .onTouchesMove((event, state) => {
      const y = event.allTouches[0]?.y ?? 0;
      const dy = y - touchStartY.value;
      if (refreshingSv.value) {
        state.fail();
        return;
      }
      if (scrollY.value > 1) {
        state.fail();
        return;
      }
      if (dy > ACTIVATE_DY) {
        state.activate();
      } else if (dy < -8) {
        state.fail();
      }
    })
    .onUpdate((event) => {
      if (refreshingSv.value || scrollY.value > 1) {
        pull.value = refreshingSv.value ? 56 : 0;
        return;
      }
      pull.value =
        event.translationY > 0
          ? Math.min(event.translationY * 0.45, MAX_PULL)
          : 0;
    })
    .onEnd(() => {
      if (refreshingSv.value) return;
      if (pull.value >= THRESHOLD) {
        pull.value = withSpring(56, { damping: 18, stiffness: 200 });
        runOnJS(triggerRefresh)();
      } else {
        pull.value = withSpring(0, { damping: 18, stiffness: 200 });
      }
    })
    .onFinalize(() => {
      if (!refreshingSv.value && pull.value < THRESHOLD) {
        pull.value = withSpring(0, { damping: 18, stiffness: 200 });
      }
    });

  const indicatorStyle = useAnimatedStyle(() => ({
    height: pull.value,
    opacity: pull.value > 8 ? 1 : pull.value / 8,
  }));

  const child = Children.only(children);
  if (!isValidElement(child)) {
    return null;
  }

  const list = cloneElement(child, {
    scrollEventThrottle: 16,
    onScroll: (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      scrollY.value = event.nativeEvent.contentOffset.y;
      child.props.onScroll?.(event);
    },
  });

  return (
    <GestureDetector gesture={pan}>
      <View style={styles.root}>
        <View style={styles.list}>{list}</View>
        <Animated.View
          pointerEvents="none"
          style={[styles.indicator, indicatorStyle]}
        >
          <ActivityIndicator color={colors.primary} />
        </Animated.View>
      </View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    overflow: 'hidden',
  },
  indicator: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    alignItems: 'center',
    justifyContent: 'flex-end',
    paddingBottom: 8,
    overflow: 'hidden',
    zIndex: 2,
  },
  list: {
    flex: 1,
  },
});
