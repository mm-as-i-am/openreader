import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

import type { FeedSortMode, SortOrder } from '@/db/types';
import { normalizeArticleFont } from '@/utils/articleFont';

export type { SortOrder, FeedSortMode };
export type ViewMode = 'list' | 'grid' | 'cards';
export type ThemePreference = 'system' | 'light' | 'dark';

export type SyncMode = 'off' | 'on' | 'wifi';
export type SyncIntervalHours = 1 | 2 | 4 | 6 | 12 | 24;
export type ArticleLimit = 100 | 200 | 500 | 1000 | 2000 | 5000 | 10000;
export type CleanupAge =
  | 'immediate'
  | '1d'
  | '2d'
  | '3d'
  | '5d'
  | '1w'
  | '2w'
  | '4w'
  | 'never';
export type NotificationSoundId = 'default' | 'chime' | 'ping' | 'silent';
export type MarkReadFabSide = 'left' | 'right' | 'hidden';
export type DoubleTapAction = 'none' | 'webview' | 'browser';
export type ArticleViewFormat = 'feed' | 'web';
export type AutoBackupSchedule = 'off' | 'daily' | 'weekly';
export type ArticleFont = 'system' | 'sans' | 'serif' | 'mono';

export type Prefs = {
  unreadOnly: boolean;
  detailedList: boolean;
  sortOrder: SortOrder;
  groupByFeed: boolean;
  markReadOnScroll: boolean;
  viewMode: ViewMode;
  showImages: boolean;
  loadRemoteImages: boolean;
  loadFaviconDuckDuckGo: boolean;
  fontSizeStep: number;
  lineHeightStep: number;
  listFontSizeStep: number;
  listLineHeightStep: number;
  listFont: ArticleFont;
  articleFont: ArticleFont;
  theme: ThemePreference;
  feedSortMode: FeedSortMode;

  autoUpdate: SyncMode;
  syncIntervalHours: SyncIntervalHours;
  articleLimitPerFeed: ArticleLimit;
  syncOnStart: SyncMode;

  showNotifications: boolean;
  playNotificationSound: boolean;
  notificationSound: NotificationSoundId;
  vibrateOnNew: boolean;
  ledOnNew: boolean;

  cleanupReadAge: CleanupAge;
  cleanupUnreadAge: CleanupAge;
  keepStarredOnCleanup: boolean;

  landscapeDualView: boolean;
  dualPaneLeftPercent: number;
  showAllArticles: boolean;
  showStarredArticles: boolean;
  showTags: boolean;

  headerShowUnreadOnly: boolean;
  headerShowRefresh: boolean;
  headerShowSearch: boolean;
  headerShowOpenInBrowser: boolean;

  markReadFabSide: MarkReadFabSide;
  markReadConfirm: boolean;
  articleViewFormat: ArticleViewFormat;
  doubleTapAction: DoubleTapAction;
  voiceReading: boolean;

  autoBackup: AutoBackupSchedule;
  autoBackupFolderUri: string | null;
  lastAutoBackupAt: number | null;

  biometricLock: boolean;
  disableScreenshots: boolean;

  introCompleted: boolean;
};

type PrefsContextValue = Prefs & {
  setUnreadOnly: (value: boolean) => void;
  setDetailedList: (value: boolean) => void;
  setSortOrder: (value: SortOrder) => void;
  setGroupByFeed: (value: boolean) => void;
  setMarkReadOnScroll: (value: boolean) => void;
  setViewMode: (value: ViewMode) => void;
  setShowImages: (value: boolean) => void;
  setLoadRemoteImages: (value: boolean) => void;
  setLoadFaviconDuckDuckGo: (value: boolean) => void;
  setFontSizeStep: (value: number) => void;
  setLineHeightStep: (value: number) => void;
  setListFontSizeStep: (value: number) => void;
  setListLineHeightStep: (value: number) => void;
  setListFont: (value: ArticleFont) => void;
  setArticleFont: (value: ArticleFont) => void;
  setTheme: (value: ThemePreference) => void;
  setFeedSortMode: (value: FeedSortMode) => void;
  setAutoUpdate: (value: SyncMode) => void;
  setSyncIntervalHours: (value: SyncIntervalHours) => void;
  setArticleLimitPerFeed: (value: ArticleLimit) => void;
  setSyncOnStart: (value: SyncMode) => void;
  setShowNotifications: (value: boolean) => void;
  setPlayNotificationSound: (value: boolean) => void;
  setNotificationSound: (value: NotificationSoundId) => void;
  setVibrateOnNew: (value: boolean) => void;
  setLedOnNew: (value: boolean) => void;
  setCleanupReadAge: (value: CleanupAge) => void;
  setCleanupUnreadAge: (value: CleanupAge) => void;
  setKeepStarredOnCleanup: (value: boolean) => void;
  setLandscapeDualView: (value: boolean) => void;
  setDualPaneLeftPercent: (value: number) => void;
  setShowAllArticles: (value: boolean) => void;
  setShowStarredArticles: (value: boolean) => void;
  setShowTags: (value: boolean) => void;
  setHeaderShowUnreadOnly: (value: boolean) => void;
  setHeaderShowRefresh: (value: boolean) => void;
  setHeaderShowSearch: (value: boolean) => void;
  setHeaderShowOpenInBrowser: (value: boolean) => void;
  setMarkReadFabSide: (value: MarkReadFabSide) => void;
  setMarkReadConfirm: (value: boolean) => void;
  setArticleViewFormat: (value: ArticleViewFormat) => void;
  setDoubleTapAction: (value: DoubleTapAction) => void;
  setVoiceReading: (value: boolean) => void;
  setAutoBackup: (value: AutoBackupSchedule) => void;
  setAutoBackupFolderUri: (value: string | null) => void;
  setLastAutoBackupAt: (value: number | null) => void;
  setBiometricLock: (value: boolean) => void;
  setDisableScreenshots: (value: boolean) => void;
  setIntroCompleted: (value: boolean) => void;
  replacePrefs: (value: Partial<Prefs>) => void;
  ready: boolean;
};

export const PREFS_STORAGE_KEY = 'feedr.prefs';
const FONT_MIN = -2;
const FONT_MAX = 4;
const LINE_MIN = -2;
const LINE_MAX = 4;
const PANE_PERCENT_MIN = 20;
const PANE_PERCENT_MAX = 60;

export const prefsDefaults: Prefs = {
  unreadOnly: false,
  detailedList: true,
  sortOrder: 'newest',
  groupByFeed: false,
  markReadOnScroll: false,
  viewMode: 'list',
  showImages: true,
  loadRemoteImages: true,
  loadFaviconDuckDuckGo: true,
  fontSizeStep: 0,
  lineHeightStep: 0,
  listFontSizeStep: 0,
  listLineHeightStep: 0,
  listFont: 'system',
  articleFont: 'system',
  theme: 'system',
  feedSortMode: 'az',

  autoUpdate: 'on',
  syncIntervalHours: 1,
  articleLimitPerFeed: 10000,
  syncOnStart: 'on',

  showNotifications: false,
  playNotificationSound: false,
  notificationSound: 'default',
  vibrateOnNew: false,
  ledOnNew: false,

  cleanupReadAge: '1w',
  cleanupUnreadAge: 'never',
  keepStarredOnCleanup: true,

  landscapeDualView: true,
  dualPaneLeftPercent: 33,
  showAllArticles: true,
  showStarredArticles: true,
  showTags: false,

  headerShowUnreadOnly: true,
  headerShowRefresh: true,
  headerShowSearch: true,
  headerShowOpenInBrowser: true,

  markReadFabSide: 'right',
  markReadConfirm: false,
  articleViewFormat: 'feed',
  doubleTapAction: 'webview',
  voiceReading: true,

  autoBackup: 'off',
  autoBackupFolderUri: null,
  lastAutoBackupAt: null,

  biometricLock: false,
  disableScreenshots: false,

  introCompleted: false,
};

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

const PrefsContext = createContext<PrefsContextValue | null>(null);

export function PrefsProvider({ children }: { children: ReactNode }) {
  const [prefs, setPrefs] = useState<Prefs>(prefsDefaults);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const loaded = await loadPrefsFromStorage();
        if (mounted) setPrefs(loaded);
      } finally {
        if (mounted) setReady(true);
      }
    })();
    return () => {
      mounted = false;
    };
  }, []);

  const persist = useCallback(async (next: Prefs) => {
    setPrefs(next);
    await AsyncStorage.setItem(PREFS_STORAGE_KEY, JSON.stringify(next));
  }, []);

  const patch = useCallback(
    (partial: Partial<Prefs>) => {
      void persist({ ...prefs, ...partial });
    },
    [persist, prefs]
  );

  const value = useMemo(
    () => ({
      ...prefs,
      setUnreadOnly: (value: boolean) => patch({ unreadOnly: value }),
      setDetailedList: (value: boolean) => patch({ detailedList: value }),
      setSortOrder: (value: SortOrder) => patch({ sortOrder: value }),
      setGroupByFeed: (value: boolean) => patch({ groupByFeed: value }),
      setMarkReadOnScroll: (value: boolean) => patch({ markReadOnScroll: value }),
      setViewMode: (value: ViewMode) => patch({ viewMode: value }),
      setShowImages: (value: boolean) => patch({ showImages: value }),
      setLoadRemoteImages: (value: boolean) => patch({ loadRemoteImages: value }),
      setLoadFaviconDuckDuckGo: (value: boolean) =>
        patch({ loadFaviconDuckDuckGo: value }),
      setFontSizeStep: (value: number) =>
        patch({ fontSizeStep: clamp(value, FONT_MIN, FONT_MAX) }),
      setLineHeightStep: (value: number) =>
        patch({ lineHeightStep: clamp(value, LINE_MIN, LINE_MAX) }),
      setListFontSizeStep: (value: number) =>
        patch({ listFontSizeStep: clamp(value, FONT_MIN, FONT_MAX) }),
      setListLineHeightStep: (value: number) =>
        patch({ listLineHeightStep: clamp(value, LINE_MIN, LINE_MAX) }),
      setListFont: (value: ArticleFont) =>
        patch({ listFont: normalizeArticleFont(value) }),
      setArticleFont: (value: ArticleFont) =>
        patch({ articleFont: normalizeArticleFont(value) }),
      setTheme: (value: ThemePreference) => patch({ theme: value }),
      setFeedSortMode: (value: FeedSortMode) => patch({ feedSortMode: value }),
      setAutoUpdate: (value: SyncMode) => patch({ autoUpdate: value }),
      setSyncIntervalHours: (value: SyncIntervalHours) =>
        patch({ syncIntervalHours: value }),
      setArticleLimitPerFeed: (value: ArticleLimit) =>
        patch({ articleLimitPerFeed: value }),
      setSyncOnStart: (value: SyncMode) => patch({ syncOnStart: value }),
      setShowNotifications: (value: boolean) => patch({ showNotifications: value }),
      setPlayNotificationSound: (value: boolean) =>
        patch({ playNotificationSound: value }),
      setNotificationSound: (value: NotificationSoundId) =>
        patch({ notificationSound: value }),
      setVibrateOnNew: (value: boolean) => patch({ vibrateOnNew: value }),
      setLedOnNew: (value: boolean) => patch({ ledOnNew: value }),
      setCleanupReadAge: (value: CleanupAge) => patch({ cleanupReadAge: value }),
      setCleanupUnreadAge: (value: CleanupAge) => patch({ cleanupUnreadAge: value }),
      setKeepStarredOnCleanup: (value: boolean) =>
        patch({ keepStarredOnCleanup: value }),
      setLandscapeDualView: (value: boolean) => patch({ landscapeDualView: value }),
      setDualPaneLeftPercent: (value: number) =>
        patch({
          dualPaneLeftPercent: Math.round(
            clamp(value, PANE_PERCENT_MIN, PANE_PERCENT_MAX)
          ),
        }),
      setShowAllArticles: (value: boolean) => patch({ showAllArticles: value }),
      setShowStarredArticles: (value: boolean) =>
        patch({ showStarredArticles: value }),
      setShowTags: (value: boolean) => patch({ showTags: value }),
      setHeaderShowUnreadOnly: (value: boolean) =>
        patch({ headerShowUnreadOnly: value }),
      setHeaderShowRefresh: (value: boolean) => patch({ headerShowRefresh: value }),
      setHeaderShowSearch: (value: boolean) => patch({ headerShowSearch: value }),
      setHeaderShowOpenInBrowser: (value: boolean) =>
        patch({ headerShowOpenInBrowser: value }),
      setMarkReadFabSide: (value: MarkReadFabSide) => patch({ markReadFabSide: value }),
      setMarkReadConfirm: (value: boolean) => patch({ markReadConfirm: value }),
      setArticleViewFormat: (value: ArticleViewFormat) =>
        patch({ articleViewFormat: value }),
      setDoubleTapAction: (value: DoubleTapAction) => patch({ doubleTapAction: value }),
      setVoiceReading: (value: boolean) => patch({ voiceReading: value }),
      setAutoBackup: (value: AutoBackupSchedule) => patch({ autoBackup: value }),
      setAutoBackupFolderUri: (value: string | null) =>
        patch({ autoBackupFolderUri: value }),
      setLastAutoBackupAt: (value: number | null) => patch({ lastAutoBackupAt: value }),
      setBiometricLock: (value: boolean) => patch({ biometricLock: value }),
      setDisableScreenshots: (value: boolean) => patch({ disableScreenshots: value }),
      setIntroCompleted: (value: boolean) => patch({ introCompleted: value }),
      replacePrefs: (value: Partial<Prefs>) => {
        void persist({
          ...prefsDefaults,
          ...value,
          fontSizeStep: clamp(
            value.fontSizeStep ?? prefsDefaults.fontSizeStep,
            FONT_MIN,
            FONT_MAX
          ),
          lineHeightStep: clamp(
            value.lineHeightStep ?? prefsDefaults.lineHeightStep,
            LINE_MIN,
            LINE_MAX
          ),
          listFontSizeStep: clamp(
            value.listFontSizeStep ?? prefsDefaults.listFontSizeStep,
            FONT_MIN,
            FONT_MAX
          ),
          listLineHeightStep: clamp(
            value.listLineHeightStep ?? prefsDefaults.listLineHeightStep,
            LINE_MIN,
            LINE_MAX
          ),
          listFont: normalizeArticleFont(
            value.listFont ?? prefsDefaults.listFont
          ),
          articleFont: normalizeArticleFont(
            value.articleFont ?? prefsDefaults.articleFont
          ),
          dualPaneLeftPercent: Math.round(
            clamp(
              value.dualPaneLeftPercent ?? prefsDefaults.dualPaneLeftPercent,
              PANE_PERCENT_MIN,
              PANE_PERCENT_MAX
            )
          ),
        });
      },
      ready,
    }),
    [prefs, patch, persist, ready]
  );

  return <PrefsContext.Provider value={value}>{children}</PrefsContext.Provider>;
}

export function usePrefs() {
  const ctx = useContext(PrefsContext);
  if (!ctx) throw new Error('usePrefs must be used within PrefsProvider');
  return ctx;
}

const PREFS_UI_DEFAULTS_VERSION = 2;

export async function loadPrefsFromStorage(): Promise<Prefs> {
  try {
    const raw = await AsyncStorage.getItem(PREFS_STORAGE_KEY);
    if (!raw) return { ...prefsDefaults };
    const parsed = JSON.parse(raw) as Partial<Prefs> & {
      autoloadArticleLink?: boolean;
      prefsUiDefaultsVersion?: number;
    };
    let articleViewFormat = parsed.articleViewFormat ?? prefsDefaults.articleViewFormat;
    if (parsed.articleViewFormat == null && parsed.autoloadArticleLink === true) {
      articleViewFormat = 'web';
    }
    const migrated =
      (parsed.prefsUiDefaultsVersion ?? 0) < PREFS_UI_DEFAULTS_VERSION
        ? {
            landscapeDualView: prefsDefaults.landscapeDualView,
            doubleTapAction: prefsDefaults.doubleTapAction,
            voiceReading: prefsDefaults.voiceReading,
            prefsUiDefaultsVersion: PREFS_UI_DEFAULTS_VERSION,
          }
        : {};
    const next = {
      ...prefsDefaults,
      ...parsed,
      ...migrated,
      articleViewFormat,
      fontSizeStep: clamp(parsed.fontSizeStep ?? 0, FONT_MIN, FONT_MAX),
      lineHeightStep: clamp(parsed.lineHeightStep ?? 0, LINE_MIN, LINE_MAX),
      listFontSizeStep: clamp(parsed.listFontSizeStep ?? 0, FONT_MIN, FONT_MAX),
      listLineHeightStep: clamp(parsed.listLineHeightStep ?? 0, LINE_MIN, LINE_MAX),
      listFont: normalizeArticleFont(parsed.listFont),
      articleFont: normalizeArticleFont(parsed.articleFont),
      dualPaneLeftPercent: Math.round(
        clamp(
          parsed.dualPaneLeftPercent ?? prefsDefaults.dualPaneLeftPercent,
          PANE_PERCENT_MIN,
          PANE_PERCENT_MAX
        )
      ),
    };
    if ((parsed.prefsUiDefaultsVersion ?? 0) < PREFS_UI_DEFAULTS_VERSION) {
      await AsyncStorage.setItem(
        PREFS_STORAGE_KEY,
        JSON.stringify({ ...next, prefsUiDefaultsVersion: PREFS_UI_DEFAULTS_VERSION })
      );
    }
    return next;
  } catch {
    return { ...prefsDefaults };
  }
}

export {
  FONT_MIN,
  FONT_MAX,
  LINE_MIN,
  LINE_MAX,
  PANE_PERCENT_MIN,
  PANE_PERCENT_MAX,
};
