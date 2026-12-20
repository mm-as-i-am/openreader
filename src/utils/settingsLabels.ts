import type {
  ArticleLimit,
  CleanupAge,
  DoubleTapAction,
  NotificationSoundId,
  SyncIntervalHours,
  SyncMode,
} from '@/context/PrefsContext';

type T = (key: string, options?: Record<string, string | number>) => string;

export function syncModeLabel(mode: SyncMode, t: T): string {
  if (mode === 'off') return t('syncModeOff');
  if (mode === 'wifi') return t('syncModeWifi');
  return t('syncModeOn');
}

export function syncIntervalLabel(hours: SyncIntervalHours, t: T): string {
  if (hours === 1) return t('everyHour');
  return t('everyHours', { n: hours });
}

export function articleLimitLabel(limit: ArticleLimit): string {
  return String(limit);
}

export function cleanupAgeLabel(age: CleanupAge, t: T): string {
  const map: Record<CleanupAge, string> = {
    immediate: 'cleanupImmediate',
    '1d': 'cleanup1d',
    '2d': 'cleanup2d',
    '3d': 'cleanup3d',
    '5d': 'cleanup5d',
    '1w': 'cleanup1w',
    '2w': 'cleanup2w',
    '4w': 'cleanup4w',
    never: 'cleanupNever',
  };
  return t(map[age]);
}

export function soundLabel(id: NotificationSoundId, t: T): string {
  const map: Record<NotificationSoundId, string> = {
    default: 'soundDefault',
    chime: 'soundChime',
    ping: 'soundPing',
    silent: 'soundSilent',
  };
  return t(map[id]);
}

export function doubleTapLabel(action: DoubleTapAction, t: T): string {
  if (action === 'webview') return t('doubleTapWebview');
  if (action === 'browser') return t('doubleTapBrowser');
  return t('doubleTapNone');
}

export const SYNC_MODE_OPTIONS: SyncMode[] = ['off', 'on', 'wifi'];
export const SYNC_INTERVAL_OPTIONS: SyncIntervalHours[] = [1, 2, 4, 6, 12, 24];
export const ARTICLE_LIMIT_OPTIONS: ArticleLimit[] = [
  100, 200, 500, 1000, 2000, 5000, 10000,
];
export const CLEANUP_AGE_OPTIONS: CleanupAge[] = [
  'immediate',
  '1d',
  '2d',
  '3d',
  '5d',
  '1w',
  '2w',
  '4w',
  'never',
];
export const SOUND_OPTIONS: NotificationSoundId[] = [
  'default',
  'chime',
  'ping',
  'silent',
];
export const DOUBLE_TAP_OPTIONS: DoubleTapAction[] = ['none', 'webview', 'browser'];
