import {
  createContext,
  useContext,
  useMemo,
  type ReactNode,
} from 'react';
import { useColorScheme } from 'react-native';
import { usePrefs } from '@/context/PrefsContext';
import { darkColors, lightColors, type ThemeColors } from '@/theme/colors';

type ThemeContextValue = {
  colors: ThemeColors;
  resolved: 'light' | 'dark';
};

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function ThemeProvider({ children }: { children: ReactNode }) {
  const { theme } = usePrefs();
  const system = useColorScheme();

  const value = useMemo(() => {
    const resolved: 'light' | 'dark' =
      theme === 'system' ? (system === 'dark' ? 'dark' : 'light') : theme;
    return {
      resolved,
      colors: resolved === 'dark' ? darkColors : lightColors,
    };
  }, [theme, system]);

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme must be used within ThemeProvider');
  return ctx;
}
