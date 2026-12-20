import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import type { TextStyle } from 'react-native';
import type { Ionicons } from '@expo/vector-icons';

export type AppChromeState = {
  title: string;
  subtitle?: string | null;
  leftIcon?: keyof typeof Ionicons.glyphMap;
  onLeftPress?: () => void;
  onTitlePress?: () => void;
  titleCaret?: boolean;
  titleStyle?: TextStyle;
  right?: ReactNode;
  /** When false, layout hides AppBar (e.g. search header owns the top). */
  visible?: boolean;
}

type AppChromeContextValue = {
  chrome: AppChromeState;
  setChrome: (next: AppChromeState) => void;
};

const defaults: AppChromeState = {
  title: '',
  leftIcon: 'arrow-back',
};

const AppChromeContext = createContext<AppChromeContextValue | null>(null);

export function AppChromeProvider({ children }: { children: ReactNode }) {
  const [chrome, setChromeState] = useState<AppChromeState>(defaults);
  const setChrome = useCallback((next: AppChromeState) => {
    setChromeState(next);
  }, []);
  const value = useMemo(() => ({ chrome, setChrome }), [chrome, setChrome]);
  return (
    <AppChromeContext.Provider value={value}>{children}</AppChromeContext.Provider>
  );
}

export function useAppChrome() {
  const ctx = useContext(AppChromeContext);
  if (!ctx) throw new Error('useAppChrome must be used within AppChromeProvider');
  return ctx;
}
