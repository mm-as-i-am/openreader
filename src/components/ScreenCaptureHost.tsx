import { useEffect } from 'react';
import { Platform } from 'react-native';
import * as ScreenCapture from 'expo-screen-capture';
import { usePrefs } from '@/context/PrefsContext';

const CAPTURE_KEY = 'openreader-screenshots';

export function ScreenCaptureHost() {
  const { ready, disableScreenshots } = usePrefs();

  useEffect(() => {
    if (!ready) return;
    if (Platform.OS !== 'ios' && Platform.OS !== 'android') return;

    let cancelled = false;
    void (async () => {
      try {
        if (disableScreenshots) {
          await ScreenCapture.preventScreenCaptureAsync(CAPTURE_KEY);
          if (!cancelled && Platform.OS === 'ios') {
            await ScreenCapture.enableAppSwitcherProtectionAsync(1);
          }
        } else {
          await ScreenCapture.allowScreenCaptureAsync(CAPTURE_KEY);
          if (!cancelled && Platform.OS === 'ios') {
            await ScreenCapture.disableAppSwitcherProtectionAsync();
          }
        }
      } catch {
        // Native capture APIs are unavailable on some runtimes.
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [ready, disableScreenshots]);

  return null;
}
