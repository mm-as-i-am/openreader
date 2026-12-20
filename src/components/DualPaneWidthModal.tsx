import { useCallback, useEffect, useMemo, useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import {
  Gesture,
  GestureDetector,
  GestureHandlerRootView,
} from 'react-native-gesture-handler';
import Animated, {
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
} from 'react-native-reanimated';
import { AppTextInput } from '@/components/AppTextInput';
import { useLocale } from '@/context/LocaleContext';
import {
  PANE_PERCENT_MAX,
  PANE_PERCENT_MIN,
} from '@/context/PrefsContext';
import { useTheme } from '@/context/ThemeContext';

const TRACK_W = 200;
const THUMB = 22;
const STEP_BTN = 40;

type Props = {
  visible: boolean;
  value: number;
  onChange: (percent: number) => void;
  onClose: () => void;
};

function clampPercent(n: number): number {
  return Math.round(Math.min(PANE_PERCENT_MAX, Math.max(PANE_PERCENT_MIN, n)));
}

function percentToX(percent: number): number {
  const t =
    (clampPercent(percent) - PANE_PERCENT_MIN) /
    (PANE_PERCENT_MAX - PANE_PERCENT_MIN);
  return t * (TRACK_W - THUMB);
}

function xToPercent(x: number): number {
  const clamped = Math.min(TRACK_W - THUMB, Math.max(0, x));
  const t = clamped / (TRACK_W - THUMB);
  return clampPercent(
    PANE_PERCENT_MIN + t * (PANE_PERCENT_MAX - PANE_PERCENT_MIN)
  );
}

export function DualPaneWidthModal({ visible, value, onChange, onClose }: Props) {
  const { t } = useLocale();
  const { colors } = useTheme();
  const [draft, setDraft] = useState(String(value));
  const thumbX = useSharedValue(percentToX(value));
  const startX = useSharedValue(0);
  const [seen, setSeen] = useState({ visible, value });

  if (visible && (seen.visible !== visible || seen.value !== value)) {
    setSeen({ visible, value });
    setDraft(String(value));
  } else if (!visible && seen.visible) {
    setSeen({ visible, value });
  }

  useEffect(() => {
    if (!visible) return;
    thumbX.set(percentToX(value));
  }, [visible, value, thumbX]);

  const commitText = (raw: string) => {
    const parsed = Number.parseInt(raw.replace(/[^\d]/g, ''), 10);
    if (!Number.isFinite(parsed)) {
      setDraft(String(value));
      return;
    }
    const next = clampPercent(parsed);
    setDraft(String(next));
    thumbX.set(percentToX(next));
    onChange(next);
  };

  /** Stable JS-thread bridge: convert thumb X → percent off the UI worklet. */
  const notifyFromX = useCallback(
    (nextX: number) => {
      const clamped = xToPercent(nextX);
      setDraft(String(clamped));
      onChange(clamped);
    },
    [onChange]
  );

  const stepBy = (delta: number) => {
    const current = clampPercent(Number.parseInt(draft, 10) || value);
    const next = clampPercent(current + delta);
    setDraft(String(next));
    thumbX.set(percentToX(next));
    onChange(next);
  };

  const pan = useMemo(
    () =>
      Gesture.Pan()
        .minDistance(0)
        .onStart(() => {
          startX.set(thumbX.get());
        })
        .onUpdate((e) => {
          const nextX = Math.min(
            TRACK_W - THUMB,
            Math.max(0, startX.get() + e.translationX)
          );
          thumbX.set(nextX);
          runOnJS(notifyFromX)(nextX);
        }),
    [notifyFromX, startX, thumbX]
  );

  const thumbStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: thumbX.get() }],
  }));

  const fillWidth = percentToX(Number(draft) || value) + THUMB / 2;

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <GestureHandlerRootView style={styles.ghRoot}>
        <Pressable style={styles.backdrop} onPress={onClose}>
          <Pressable
            style={[styles.card, { backgroundColor: colors.surface }]}
            onPress={(e) => e.stopPropagation()}
          >
            <Text style={[styles.title, { color: colors.text }]}>{t('dualPaneWidth')}</Text>
            <Text style={[styles.hint, { color: colors.textMuted }]}>
              {t('dualPaneWidthHint', { min: PANE_PERCENT_MIN, max: PANE_PERCENT_MAX })}
            </Text>

            <View style={styles.inputRow}>
              <AppTextInput
                value={draft}
                onChangeText={setDraft}
                onBlur={() => commitText(draft)}
                onSubmitEditing={() => commitText(draft)}
                keyboardType="number-pad"
                returnKeyType="done"
                selectTextOnFocus
                style={[
                  styles.input,
                  {
                    color: colors.text,
                    backgroundColor: colors.background,
                    borderColor: colors.border,
                  },
                ]}
              />
              <Text style={[styles.suffix, { color: colors.textSecondary }]}>%</Text>
            </View>

            <View style={styles.sliderRow}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Decrease"
                onPress={() => stepBy(-1)}
                style={styles.stepBtn}
                hitSlop={4}
              >
                <Ionicons name="remove" size={22} color={colors.text} />
              </Pressable>

              <GestureDetector gesture={pan}>
                <View style={styles.sliderBlock}>
                  <View style={[styles.track, { backgroundColor: colors.border }]}>
                    <View
                      style={[
                        styles.trackFill,
                        {
                          backgroundColor: colors.primary,
                          width: fillWidth,
                        },
                      ]}
                    />
                  </View>
                  <Animated.View
                    style={[
                      styles.thumb,
                      thumbStyle,
                      { backgroundColor: colors.primary, borderColor: colors.surface },
                    ]}
                    pointerEvents="none"
                  />
                </View>
              </GestureDetector>

              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Increase"
                onPress={() => stepBy(1)}
                style={styles.stepBtn}
                hitSlop={4}
              >
                <Ionicons name="add" size={22} color={colors.text} />
              </Pressable>
            </View>

            <Pressable onPress={onClose} style={styles.doneBtn} hitSlop={8}>
              <Text style={[styles.doneLabel, { color: colors.primary }]}>
                {t('done').toUpperCase()}
              </Text>
            </Pressable>
          </Pressable>
        </Pressable>
      </GestureHandlerRootView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  ghRoot: {
    flex: 1,
  },
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.4)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  card: {
    borderRadius: 8,
    padding: 20,
    width: '100%',
    maxWidth: 340,
  },
  title: {
    fontSize: 17,
    fontWeight: '600',
  },
  hint: {
    marginTop: 4,
    fontSize: 13,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 16,
    gap: 8,
  },
  input: {
    width: 72,
    borderWidth: 1,
    borderRadius: 2,
    textAlign: 'center',
    fontSize: 16,
    paddingVertical: 8,
  },
  suffix: {
    fontSize: 16,
  },
  sliderRow: {
    marginTop: 20,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  stepBtn: {
    width: STEP_BTN,
    height: STEP_BTN,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sliderBlock: {
    height: 44,
    width: TRACK_W,
    justifyContent: 'center',
  },
  track: {
    height: 4,
    borderRadius: 2,
    width: TRACK_W,
  },
  trackFill: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    borderRadius: 2,
  },
  thumb: {
    position: 'absolute',
    left: 0,
    top: (44 - THUMB) / 2,
    width: THUMB,
    height: THUMB,
    borderRadius: THUMB / 2,
    borderWidth: 2,
  },
  doneBtn: {
    alignSelf: 'flex-end',
    marginTop: 20,
    paddingVertical: 6,
    paddingHorizontal: 4,
  },
  doneLabel: {
    fontSize: 14,
    fontWeight: '700',
    letterSpacing: 0.3,
  },
});
