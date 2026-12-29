import { Platform } from 'react-native';
import * as Haptics from 'expo-haptics';

function ignoreFailure(promise: Promise<void>): void {
  void promise.catch(() => {});
}

/** Selection tick when starring or unstarring an article. */
export function hapticStar(): void {
  ignoreFailure(Haptics.selectionAsync());
}

/** Feedback when a feed or article long-press context menu opens. */
export function hapticContextMenu(): void {
  if (Platform.OS === 'android') {
    ignoreFailure(
      Haptics.performAndroidHapticsAsync(Haptics.AndroidHaptics.Long_Press)
    );
    return;
  }
  ignoreFailure(Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium));
}

/** Feedback when the mark-as-read FAB is pressed. */
export function hapticMarkReadClick(): void {
  if (Platform.OS === 'android') {
    ignoreFailure(
      Haptics.performAndroidHapticsAsync(Haptics.AndroidHaptics.Drag_Start)
    );
    return;
  }
  ignoreFailure(Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light));
}

/** Feedback when the mark-as-read FAB is dragged onto the target. */
export function hapticMarkReadOverTarget(): void {
  if (Platform.OS === 'android') {
    ignoreFailure(
      Haptics.performAndroidHapticsAsync(Haptics.AndroidHaptics.Segment_Tick)
    );
    return;
  }
  ignoreFailure(Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light));
}

/** Feedback when the mark-as-read FAB drag ends. */
export function hapticMarkReadDrop(): void {
  if (Platform.OS === 'android') {
    ignoreFailure(
      Haptics.performAndroidHapticsAsync(Haptics.AndroidHaptics.Gesture_End)
    );
    return;
  }
  ignoreFailure(Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium));
}
