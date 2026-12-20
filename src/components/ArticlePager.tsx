import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  cancelAnimation,
  runOnJS,
  runOnUI,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  type SharedValue,
} from 'react-native-reanimated';
import { ArticleBody, type ArticlePaneData } from '@/components/ArticleBody';
import { useTheme } from '@/context/ThemeContext';

type Props = {
  current: ArticlePaneData;
  /** Article higher in the feed (drag right). */
  higher: ArticlePaneData | null;
  /** Article lower in the feed (drag left). */
  lower: ArticlePaneData | null;
  onNavigate: (id: number) => void;
  onTap?: () => void;
  onDoubleTap?: () => void;
  onScrollActivity?: (scrolling: boolean) => void;
  bottomInset?: number;
};

export type ArticlePagerHandle = {
  goHigher: () => void;
  goLower: () => void;
};

const SPRING = { damping: 22, stiffness: 220, mass: 0.9 };

type PaneTriple = [
  ArticlePaneData | null,
  ArticlePaneData | null,
  ArticlePaneData | null,
];

function neighborId(
  pane: ArticlePaneData | null,
  currentId: number
): number | null {
  if (!pane || pane.item.id === currentId) return null;
  return pane.item.id;
}

function syncPaneData(
  prev: PaneTriple,
  current: ArticlePaneData,
  higher: ArticlePaneData | null,
  lower: ArticlePaneData | null
): PaneTriple {
  const incoming: ArticlePaneData[] = [];
  if (higher && higher.item.id !== current.item.id) incoming.push(higher);
  incoming.push(current);
  if (lower && lower.item.id !== current.item.id) incoming.push(lower);

  const next: PaneTriple = [prev[0], prev[1], prev[2]];
  const used = new Set<number>();

  for (let i = 0; i < 3; i++) {
    const id = next[i]?.item.id;
    const match = incoming.find((pane) => pane.item.id === id);
    if (match) {
      next[i] = match;
      used.add(i);
    }
  }

  for (const article of incoming) {
    const already = [0, 1, 2].some(
      (i) => used.has(i) && next[i]?.item.id === article.item.id
    );
    if (already) continue;
    const free = [0, 1, 2].find((i) => !used.has(i));
    if (free == null) break;
    next[free] = article;
    used.add(free);
  }

  return next;
}

function PaneLayer({
  slot,
  dragX,
  pageWidth,
  backgroundColor,
  children,
}: {
  slot: SharedValue<number>;
  dragX: SharedValue<number>;
  pageWidth: SharedValue<number>;
  backgroundColor: string;
  children: ReactNode;
}) {
  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: slot.get() * pageWidth.get() + dragX.get() }],
    width: pageWidth.get(),
  }));

  return (
    <Animated.View style={[styles.pane, { backgroundColor }, animatedStyle]}>
      {children}
    </Animated.View>
  );
}

/**
 * Three persistent absolute panes. Rest dragX = 0; each pane sits at
 * slot * width + dragX. Settle commits slot rotation on the UI thread so the
 * incoming article stays centered without snapping a strip or remounting.
 */
export const ArticlePager = forwardRef<ArticlePagerHandle, Props>(
  function ArticlePager(
    {
      current,
      higher,
      lower,
      onNavigate,
      onTap,
      onDoubleTap,
      onScrollActivity,
      bottomInset,
    },
    ref
  ) {
    const { colors } = useTheme();
    const { width } = useWindowDimensions();

    const [panes, setPanes] = useState<PaneTriple>([higher, current, lower]);
    const [seenProps, setSeenProps] = useState({ current, higher, lower });
    const [slotResetKey, setSlotResetKey] = useState(0);

    const dragX = useSharedValue(0);
    const dragStart = useSharedValue(0);
    const pageWidth = useSharedValue(width);
    const slot0 = useSharedValue(-1);
    const slot1 = useSharedValue(0);
    const slot2 = useSharedValue(1);
    const hasHigher = useSharedValue(higher != null);
    const hasLower = useSharedValue(lower != null);
    const higherIdSv = useSharedValue(higher?.item.id ?? -1);
    const lowerIdSv = useSharedValue(lower?.item.id ?? -1);
    const settling = useSharedValue(false);

    const higherNavId = neighborId(higher, current.item.id);
    const lowerNavId = neighborId(lower, current.item.id);

    useEffect(() => {
      pageWidth.set(width);
    }, [width, pageWidth]);

    useEffect(() => {
      hasHigher.set(higherNavId != null);
      hasLower.set(lowerNavId != null);
      higherIdSv.set(higherNavId ?? -1);
      lowerIdSv.set(lowerNavId ?? -1);
    }, [
      higherNavId,
      lowerNavId,
      hasHigher,
      hasLower,
      higherIdSv,
      lowerIdSv,
    ]);

    if (
      seenProps.current !== current ||
      seenProps.higher !== higher ||
      seenProps.lower !== lower
    ) {
      setSeenProps({ current, higher, lower });
      const known = panes.some((pane) => pane?.item.id === current.item.id);
      if (!known) {
        setPanes([higher, current, lower]);
        setSlotResetKey((key) => key + 1);
      } else {
        setPanes(syncPaneData(panes, current, higher, lower));
      }
    }

    useEffect(() => {
      if (slotResetKey === 0) return;
      slot0.set(-1);
      slot1.set(0);
      slot2.set(1);
      dragX.set(0);
      settling.set(false);
    }, [slotResetKey, slot0, slot1, slot2, dragX, settling]);

    useEffect(() => {
      settling.set(false);
    }, [current, higher, lower, settling]);

    const finishNavigate = useCallback(
      (navigateId: number | null) => {
        if (navigateId != null && navigateId >= 0) {
          onNavigate(navigateId);
          return;
        }
        settling.set(false);
      },
      [onNavigate, settling]
    );

    const animateTo = useCallback(
      (direction: 'higher' | 'lower') => {
        const id = direction === 'higher' ? higherNavId : lowerNavId;
        if (id == null) return;
        const dir = direction === 'lower' ? 1 : -1;
        runOnUI((goId: number, slotDir: number, pageW: number) => {
          'worklet';
          if (settling.get()) return;
          settling.set(true);
          const target = slotDir === 1 ? -pageW : pageW;
          dragX.set(
            withSpring(target, SPRING, (finished) => {
              if (!finished) return;
              if (slotDir === 1) {
                const s0 = slot0.get();
                const s1 = slot1.get();
                const s2 = slot2.get();
                slot0.set(s0 === 1 ? 0 : s0 === 0 ? -1 : 1);
                slot1.set(s1 === 1 ? 0 : s1 === 0 ? -1 : 1);
                slot2.set(s2 === 1 ? 0 : s2 === 0 ? -1 : 1);
              } else {
                const s0 = slot0.get();
                const s1 = slot1.get();
                const s2 = slot2.get();
                slot0.set(s0 === -1 ? 0 : s0 === 0 ? 1 : -1);
                slot1.set(s1 === -1 ? 0 : s1 === 0 ? 1 : -1);
                slot2.set(s2 === -1 ? 0 : s2 === 0 ? 1 : -1);
              }
              dragX.set(0);
              runOnJS(finishNavigate)(goId);
            })
          );
        })(id, dir, width);
      },
      [
        dragX,
        finishNavigate,
        higherNavId,
        lowerNavId,
        settling,
        slot0,
        slot1,
        slot2,
        width,
      ]
    );

    useImperativeHandle(
      ref,
      () => ({
        goHigher: () => animateTo('higher'),
        goLower: () => animateTo('lower'),
      }),
      [animateTo]
    );

    const pan = useMemo(
      () =>
        Gesture.Pan()
          .activeOffsetX([-12, 12])
          .failOffsetY([-10, 10])
          .onStart(() => {
            if (settling.get()) return;
            cancelAnimation(dragX);
            dragStart.set(dragX.get());
          })
          .onUpdate((event) => {
            if (settling.get()) return;
            const w = pageWidth.get();
            let next = dragStart.get() + event.translationX;
            const min = hasLower.get() ? -w : 0;
            const max = hasHigher.get() ? w : 0;
            if (next < min) {
              next = min + (next - min) * 0.25;
            } else if (next > max) {
              next = max + (next - max) * 0.25;
            }
            dragX.set(next);
          })
          .onEnd((event) => {
            if (settling.get()) return;
            const w = pageWidth.get();
            const threshold = w * 0.22;
            let target = 0;
            let goId = -1;
            let direction = 0;

            const toLower =
              (event.translationX <= -threshold || event.velocityX < -600) &&
              hasLower.get();
            const toHigher =
              (event.translationX >= threshold || event.velocityX > 600) &&
              hasHigher.get();

            if (toLower) {
              target = -w;
              goId = lowerIdSv.get();
              direction = 1;
            } else if (toHigher) {
              target = w;
              goId = higherIdSv.get();
              direction = -1;
            }

            const id = goId;
            const dir = direction;
            if (dir !== 0) settling.set(true);
            dragX.set(
              withSpring(target, SPRING, (finished) => {
                if (!finished) return;
                if (dir === 1) {
                  const s0 = slot0.get();
                  const s1 = slot1.get();
                  const s2 = slot2.get();
                  slot0.set(s0 === 1 ? 0 : s0 === 0 ? -1 : 1);
                  slot1.set(s1 === 1 ? 0 : s1 === 0 ? -1 : 1);
                  slot2.set(s2 === 1 ? 0 : s2 === 0 ? -1 : 1);
                  dragX.set(0);
                } else if (dir === -1) {
                  const s0 = slot0.get();
                  const s1 = slot1.get();
                  const s2 = slot2.get();
                  slot0.set(s0 === -1 ? 0 : s0 === 0 ? 1 : -1);
                  slot1.set(s1 === -1 ? 0 : s1 === 0 ? 1 : -1);
                  slot2.set(s2 === -1 ? 0 : s2 === 0 ? 1 : -1);
                  dragX.set(0);
                }
                runOnJS(finishNavigate)(id >= 0 ? id : null);
              })
            );
          }),
      [
        dragStart,
        dragX,
        finishNavigate,
        hasHigher,
        hasLower,
        higherIdSv,
        lowerIdSv,
        pageWidth,
        settling,
        slot0,
        slot1,
        slot2,
      ]
    );

    const slots = useMemo(() => [slot0, slot1, slot2], [slot0, slot1, slot2]);
    const currentId = current.item.id;

    return (
      <View style={[styles.viewport, { backgroundColor: colors.surface }]}>
        <GestureDetector gesture={pan}>
          <View style={styles.stage}>
            {panes.map((pane, index) => (
              <PaneLayer
                key={`pane-${index}`}
                slot={slots[index]}
                dragX={dragX}
                pageWidth={pageWidth}
                backgroundColor={colors.surface}
              >
                {pane ? (
                  <ArticleBody
                    data={pane}
                    scrollable={pane.item.id === currentId}
                    onTap={onTap}
                    onDoubleTap={onDoubleTap}
                    onScrollActivity={onScrollActivity}
                    bottomInset={bottomInset}
                    style={styles.fill}
                  />
                ) : (
                  <View
                    style={[styles.fill, { backgroundColor: colors.background }]}
                  />
                )}
              </PaneLayer>
            ))}
          </View>
        </GestureDetector>
      </View>
    );
  }
);

const styles = StyleSheet.create({
  viewport: {
    flex: 1,
    overflow: 'hidden',
  },
  stage: {
    flex: 1,
  },
  pane: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
  },
  fill: {
    flex: 1,
  },
});
