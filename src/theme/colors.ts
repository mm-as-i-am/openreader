export type ThemeColors = {
  primary: string;
  primaryDark: string;
  accent: string;
  background: string;
  surface: string;
  text: string;
  textSecondary: string;
  textMuted: string;
  border: string;
  paneDivider: string;
  unreadDot: string;
  badge: string;
  fab: string;
  fabIcon: string;
  danger: string;
  overlay: string;
  appBar: string;
  appBarText: string;
  panel: string;
  panelText: string;
  card: string;
  section: string;
};

export const lightColors: ThemeColors = {
  primary: '#1976D2',
  primaryDark: '#1565C0',
  accent: '#FF9800',
  background: '#F5F5F5',
  surface: '#FFFFFF',
  text: '#212121',
  textSecondary: '#757575',
  textMuted: '#9E9E9E',
  border: '#E0E0E0',
  paneDivider: 'rgba(0,0,0,0.3)',
  unreadDot: '#1976D2',
  badge: '#616161',
  fab: '#FAFAFA',
  fabIcon: '#616161',
  danger: '#D32F2F',
  overlay: 'rgba(0,0,0,0.45)',
  appBar: '#1976D2',
  appBarText: '#FFFFFF',
  panel: '#1565C0',
  panelText: '#FFFFFF',
  card: '#FFFFFF',
  section: '#EEEEEE',
};

export const darkColors: ThemeColors = {
  primary: '#90CAF9',
  primaryDark: '#1565C0',
  accent: '#FFB74D',
  background: '#121212',
  surface: '#1E1E1E',
  text: '#EEEEEE',
  textSecondary: '#B0B0B0',
  textMuted: '#808080',
  border: '#333333',
  paneDivider: 'rgba(255,255,255,0.3)',
  unreadDot: '#90CAF9',
  badge: '#9E9E9E',
  fab: '#2C2C2C',
  fabIcon: '#EEEEEE',
  danger: '#EF5350',
  overlay: 'rgba(0,0,0,0.6)',
  appBar: '#1E1E1E',
  appBarText: '#EEEEEE',
  panel: '#2A2A2A',
  panelText: '#EEEEEE',
  card: '#1E1E1E',
  section: '#2A2A2A',
};

/** @deprecated Prefer useTheme().colors — kept as light default for static imports. */
export const colors = lightColors;
