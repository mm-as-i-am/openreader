import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import {
  AppState,
  Pressable,
  StyleSheet,
  Text,
  View,
  type AppStateStatus,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useLocale } from '@/context/LocaleContext';
import { usePrefs } from '@/context/PrefsContext';
import { useTheme } from '@/context/ThemeContext';
import {
  authenticateBiometric,
  biometricsSupported,
  cancelBiometricAuth,
  isNativeSecurityAvailable,
  type BiometricAuthResult,
} from '@/services/appLock';
import type { LocalAuthenticationError } from 'expo-local-authentication';

type AppLockContextValue = {
  markUnlocked: () => void;
  contentVisible: boolean;
};

const AppLockContext = createContext<AppLockContextValue | null>(null);

const RETRYABLE_ERRORS = new Set<LocalAuthenticationError>([
  'app_cancel',
  'system_cancel',
  'not_available',
]);

const PROMPT_LAUNCH_MS = 500;

function isRetryable(error: LocalAuthenticationError | undefined): boolean {
  return error != null && RETRYABLE_ERRORS.has(error);
}

export function useAppLock() {
  const ctx = useContext(AppLockContext);
  if (!ctx) throw new Error('useAppLock must be used within AppLockGate');
  return ctx;
}

export function AppLockGate({ children }: { children: ReactNode }) {
  const { t } = useLocale();
  const { colors } = useTheme();
  const { ready, biometricLock } = usePrefs();
  const native = isNativeSecurityAvailable();
  const [unlocked, setUnlocked] = useState(false);
  const [supported, setSupported] = useState<boolean | null>(native ? null : false);
  const [appActive, setAppActive] = useState(AppState.currentState === 'active');
  const appState = useRef(AppState.currentState);
  const prompting = useRef(false);
  const promptStartedAt = useRef(0);
  const promptGeneration = useRef(0);
  const autoPrompted = useRef(false);
  const autoRetryUsed = useRef(false);
  const userDismissed = useRef(false);
  const unlocking = useRef(false);

  const locked =
    native && ready && supported === true && biometricLock && !unlocked;
  const cover =
    native && (!ready || (biometricLock && supported === null) || locked);

  const markUnlocked = useCallback(() => {
    setUnlocked(true);
  }, []);

  const promptUnlock = useCallback(
    async (source: 'auto' | 'manual'): Promise<BiometricAuthResult> => {
      if (!native) return { success: false };
      if (prompting.current) return { success: false, error: 'app_cancel' };

      const generation = promptGeneration.current + 1;
      promptGeneration.current = generation;
      prompting.current = true;
      promptStartedAt.current = Date.now();

      try {
        const result = await authenticateBiometric({
          promptMessage: t('biometricPrompt'),
          cancelLabel: t('cancel'),
        });
        if (generation !== promptGeneration.current) return result;
        if (result.success) {
          setUnlocked(true);
          return result;
        }
        if (
          source === 'auto' &&
          isRetryable(result.error) &&
          !autoRetryUsed.current &&
          AppState.currentState === 'active'
        ) {
          autoRetryUsed.current = true;
          prompting.current = false;
          return promptUnlock('auto');
        }
        if (result.error === 'user_cancel' || result.error === 'user_fallback') {
          userDismissed.current = true;
        }
        return result;
      } finally {
        if (generation === promptGeneration.current) {
          prompting.current = false;
        }
      }
    },
    [native, t]
  );

  useEffect(() => {
    if (!native) return;
    let cancelled = false;
    void biometricsSupported().then((value) => {
      if (!cancelled) setSupported(value);
    });
    return () => {
      cancelled = true;
    };
  }, [native]);

  useEffect(() => {
    if (!locked) {
      autoPrompted.current = false;
      autoRetryUsed.current = false;
      userDismissed.current = false;
      return;
    }
    if (!appActive || autoPrompted.current || userDismissed.current) return;
    autoPrompted.current = true;
    void promptUnlock('auto');
  }, [locked, appActive, promptUnlock]);

  useEffect(() => {
    if (!native) return;
    const onChange = (next: AppStateStatus) => {
      const prev = appState.current;
      appState.current = next;
      setAppActive(next === 'active');
      if (!biometricLock || supported !== true) return;
      // Face ID and the biometric sheet move the app to inactive. Only a real
      // background transition should lock the app again.
      if (next === 'background') {
        setUnlocked(false);
        autoPrompted.current = false;
        autoRetryUsed.current = false;
        userDismissed.current = false;
      } else if (prev === 'background' && next === 'active') {
        setUnlocked(false);
      }
    };
    const sub = AppState.addEventListener('change', onChange);
    return () => sub.remove();
  }, [native, biometricLock, supported]);

  const onUnlockPress = useCallback(async () => {
    if (!native || unlocking.current) return;
    unlocking.current = true;
    try {
      if (prompting.current) {
        const elapsed = Date.now() - promptStartedAt.current;
        const systemUiUp = AppState.currentState === 'inactive';
        if (systemUiUp || elapsed < PROMPT_LAUNCH_MS) return;
        promptGeneration.current += 1;
        await cancelBiometricAuth();
        prompting.current = false;
      }
      userDismissed.current = false;
      await promptUnlock('manual');
    } finally {
      unlocking.current = false;
    }
  }, [native, promptUnlock]);

  const contentVisible = !cover;
  const value = useMemo(
    () => ({ markUnlocked, contentVisible }),
    [markUnlocked, contentVisible]
  );

  return (
    <AppLockContext.Provider value={value}>
      {native ? (
        <View style={styles.root}>
          {children}
          {cover ? (
            <View
              style={[styles.cover, { backgroundColor: colors.background }]}
              pointerEvents="auto"
            >
              {locked ? (
                <>
                  <Ionicons name="lock-closed" size={40} color={colors.primary} />
                  <Text style={[styles.title, { color: colors.text }]}>
                    {t('biometricLock')}
                  </Text>
                  <Pressable
                    onPress={() => void onUnlockPress()}
                    style={[styles.button, { backgroundColor: colors.primary }]}
                  >
                    <Text style={styles.buttonText}>{t('biometricUnlock')}</Text>
                  </Pressable>
                </>
              ) : null}
            </View>
          ) : null}
        </View>
      ) : (
        children
      )}
    </AppLockContext.Provider>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  cover: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 16,
    zIndex: 100,
  },
  title: {
    fontSize: 18,
    fontWeight: '600',
  },
  button: {
    marginTop: 8,
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 6,
  },
  buttonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
});
