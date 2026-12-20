import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import {
  applyLocale,
  loadLocalePreference,
  saveLocalePreference,
  t as translate,
  type LocalePreference,
} from '@/i18n';

type LocaleContextValue = {
  preference: LocalePreference;
  locale: 'en' | 'de';
  setPreference: (preference: LocalePreference) => Promise<void>;
  t: typeof translate;
  ready: boolean;
};

const LocaleContext = createContext<LocaleContextValue | null>(null);

export function LocaleProvider({ children }: { children: ReactNode }) {
  const [preference, setPreferenceState] = useState<LocalePreference>('system');
  const [locale, setLocale] = useState<'en' | 'de'>('en');
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let mounted = true;
    (async () => {
      const stored = await loadLocalePreference();
      const next = applyLocale(stored);
      if (!mounted) return;
      setPreferenceState(stored);
      setLocale(next);
      setReady(true);
    })();
    return () => {
      mounted = false;
    };
  }, []);

  const setPreference = useCallback(async (next: LocalePreference) => {
    await saveLocalePreference(next);
    const resolved = applyLocale(next);
    setPreferenceState(next);
    setLocale(resolved);
  }, []);

  const value = useMemo(
    () => ({
      preference,
      locale,
      setPreference,
      t: translate,
      ready,
    }),
    [preference, locale, setPreference, ready]
  );

  return <LocaleContext.Provider value={value}>{children}</LocaleContext.Provider>;
}

export function useLocale() {
  const ctx = useContext(LocaleContext);
  if (!ctx) throw new Error('useLocale must be used within LocaleProvider');
  return ctx;
}
