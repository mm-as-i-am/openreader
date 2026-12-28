import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Animated,
  Linking,
  Platform,
  Pressable,
  Share,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { WebView, type WebViewMessageEvent } from 'react-native-webview';
import * as WebBrowser from 'expo-web-browser';
import { AppBarIconButton } from '@/components/AppBar';
import { ArticlePager, type ArticlePagerHandle } from '@/components/ArticlePager';
import type { ArticlePaneData } from '@/components/ArticleBody';
import { ArticleOverflowMenu } from '@/components/ArticleOverflowMenu';
import { ArticleTagsModal } from '@/components/ArticleTagsModal';
import { TtsLanguageModal } from '@/components/TtsLanguageModal';
import { TypographySheet } from '@/components/TypographySheet';
import { useAppChrome } from '@/context/AppChromeContext';
import { useLocale } from '@/context/LocaleContext';
import { usePrefs } from '@/context/PrefsContext';
import { useTheme } from '@/context/ThemeContext';
import {
  adjacentItemIds,
  getItem,
  itemPositionInFeed,
  setItemRead,
  setItemStarred,
} from '@/db/items';
import { setFeedTtsLanguage } from '@/db/feeds';
import type { ItemDetail } from '@/db/types';
import { resolveItemHtml } from '@/services/itemCache';
import { hapticContextMenu, hapticStar } from '@/utils/haptics';
import { safeBack } from '@/utils/navigation';
import {
  detectArticleLanguage,
  normalizeSpeechLang,
  pickSpeechVoice,
  speechLanguageTag,
  type SpeechLang,
} from '@/utils/speechLanguage';
import { decodeHtmlEntities, stripHtml } from '@/utils/text';
import { isHttpUrl } from '@/utils/urls';
import {
  fetchPageSpeechText,
  parseWebViewSpeechMessage,
  WEBVIEW_SPEECH_SCRIPT,
} from '@/utils/webViewSpeech';

type ContentMode = 'feed' | 'web';

/** Prefer item.url; fall back to http(s) guid for rows parsed before link fix. */
function articleOpenUrl(item: { url: string | null; guid?: string } | null): string | null {
  if (!item) return null;
  if (item.url && isHttpUrl(item.url)) return item.url;
  if (item.guid && isHttpUrl(item.guid)) return item.guid;
  return null;
}

async function loadPane(
  db: Parameters<typeof getItem>[0],
  id: number | null
): Promise<ArticlePaneData | null> {
  if (id == null) return null;
  const item = await getItem(db, id);
  if (!item) return null;
  const sourceHtml = item.offline_html || item.content;
  const bodyHtml = await resolveItemHtml(db, id, sourceHtml, articleOpenUrl(item));
  return { item, bodyHtml: bodyHtml ?? sourceHtml };
}

function softSyncArticleUrl(id: number) {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return;
  const next = `/article/${id}`;
  if (window.location.pathname !== next) {
    window.history.replaceState(window.history.state, '', next);
  }
}

export default function ArticleScreen() {
  const db = useSQLiteContext();
  const { t, locale } = useLocale();
  const { colors } = useTheme();
  const { setChrome } = useAppChrome();
  const {
    sortOrder,
    articleViewFormat,
    doubleTapAction,
    voiceReading,
    fontSizeStep,
  } = usePrefs();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ id: string; speak?: string }>();
  const initialId = Number(params.id);
  const autoSpeakRef = useRef(params.speak === '1');

  const [item, setItem] = useState<ItemDetail | null>(null);
  const [current, setCurrent] = useState<ArticlePaneData | null>(null);
  const [higher, setHigher] = useState<ArticlePaneData | null>(null);
  const [lower, setLower] = useState<ArticlePaneData | null>(null);
  const [position, setPosition] = useState({ current: 0, total: 0 });
  const [mode, setMode] = useState<ContentMode>('feed');
  const [menuOpen, setMenuOpen] = useState(false);
  const [tagsOpen, setTagsOpen] = useState(false);
  const [typeOpen, setTypeOpen] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [speechPaused, setSpeechPaused] = useState(false);
  const [ttsModalOpen, setTtsModalOpen] = useState(false);
  const [ttsModalLang, setTtsModalLang] = useState('en');
  const [chromeVisible, setChromeVisible] = useState(true);
  const [chromeOpacity] = useState(() => new Animated.Value(1));
  const chromeVisibleRef = useRef(true);
  const activeIdRef = useRef(initialId);
  const currentRef = useRef<ArticlePaneData | null>(null);
  const higherRef = useRef<ArticlePaneData | null>(null);
  const lowerRef = useRef<ArticlePaneData | null>(null);
  const advancingRef = useRef(false);
  const pagerRef = useRef<ArticlePagerHandle>(null);
  const speechArticleIdRef = useRef<number | null>(null);
  const speechChunksRef = useRef<string[]>([]);
  const speechIndexRef = useRef(0);
  const speechPausedRef = useRef(false);
  const speechLangRef = useRef<SpeechLang>('en');
  const webViewRef = useRef<{ injectJavaScript: (script: string) => void } | null>(
    null
  );
  const webViewLoadedRef = useRef(false);
  const webViewLoadWaitersRef = useRef<((loaded: boolean) => void)[]>([]);
  const webViewTextWaitersRef = useRef<((text: string) => void)[]>([]);

  useEffect(() => {
    chromeVisibleRef.current = chromeVisible;
    currentRef.current = current;
    higherRef.current = higher;
    lowerRef.current = lower;
  }, [chromeVisible, current, higher, lower]);

  useEffect(() => {
    Animated.timing(chromeOpacity, {
      toValue: chromeVisible ? 1 : 0,
      duration: 320,
      useNativeDriver: true,
    }).start();
  }, [chromeVisible, chromeOpacity]);

  const onScrollActivity = useCallback((scrolling: boolean) => {
    if (scrolling) {
      setChromeVisible(false);
    }
  }, []);

  const onArticleTap = useCallback(() => {
    if (!chromeVisibleRef.current) {
      setChromeVisible(true);
    }
  }, []);

  const markReadIfNeeded = useCallback(
    async (row: ItemDetail, center: ArticlePaneData) => {
      if (row.is_read) {
        return row;
      }
      await setItemRead(db, row.id, true);
      const updated = { ...row, is_read: 1 as const };
      setItem(updated);
      setCurrent({ ...center, item: { ...center.item, is_read: 1 } });
      return updated;
    },
    [db]
  );

  const load = useCallback(
    async (id: number) => {
      await Promise.resolve();
      const row = await getItem(db, id);
      if (!row) {
        setItem(null);
        setCurrent(null);
        setHigher(null);
        setLower(null);
        return;
      }

      const neighbors = await adjacentItemIds(db, row, sortOrder);
      const [center, higherPane, lowerPane] = await Promise.all([
        loadPane(db, id),
        loadPane(db, neighbors.higherId),
        loadPane(db, neighbors.lowerId),
      ]);

      if (!center) {
        setItem(null);
        setCurrent(null);
        setHigher(null);
        setLower(null);
        return;
      }

      activeIdRef.current = id;
      setItem(row);
      setCurrent(center);
      setHigher(higherPane);
      setLower(lowerPane);
      setPosition(await itemPositionInFeed(db, row, sortOrder));
      const resolvedFormat =
        row.feed_view_format === 'default'
          ? articleViewFormat
          : row.feed_view_format;
      setMode(resolvedFormat === 'web' && articleOpenUrl(row) ? 'web' : 'feed');
      await markReadIfNeeded(row, center);
    },
    [db, sortOrder, markReadIfNeeded, articleViewFormat]
  );

  useEffect(() => {
    if (!Number.isFinite(initialId)) return;
    let cancelled = false;
    void (async () => {
      await load(initialId);
      if (cancelled) return;
    })();
    return () => {
      cancelled = true;
    };
    // Initial open only — adjacent advances must not remount via params.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [db]);

  const stopSpeech = useCallback(async () => {
    try {
      const Speech = await import('expo-speech');
      await Speech.stop();
    } catch {
      /* ignore */
    }
    speechArticleIdRef.current = null;
    speechChunksRef.current = [];
    speechIndexRef.current = 0;
    speechPausedRef.current = false;
    setSpeaking(false);
    setSpeechPaused(false);
  }, []);

  const advanceTo = useCallback(
    async (id: number) => {
      const cur = currentRef.current;
      const hi = higherRef.current;
      const lo = lowerRef.current;
      if (!cur || id === cur.item.id || advancingRef.current) return;

      advancingRef.current = true;
      softSyncArticleUrl(id);
      activeIdRef.current = id;
      void stopSpeech();

      try {
        if (hi && id === hi.item.id) {
          const nextCurrent = hi;
          const nextLower = cur;
          setCurrent(nextCurrent);
          setLower(nextLower);
          setItem(nextCurrent.item);
          advancingRef.current = false;

          const neighbors = await adjacentItemIds(db, nextCurrent.item, sortOrder);
          if (activeIdRef.current !== id) return;
          const nextHigher = await loadPane(db, neighbors.higherId);
          if (activeIdRef.current !== id) return;
          setHigher(nextHigher);
          setPosition(await itemPositionInFeed(db, nextCurrent.item, sortOrder));
          if (activeIdRef.current !== id) return;
          await markReadIfNeeded(nextCurrent.item, nextCurrent);
          return;
        }

        if (lo && id === lo.item.id) {
          const nextCurrent = lo;
          const nextHigher = cur;
          setCurrent(nextCurrent);
          setHigher(nextHigher);
          setItem(nextCurrent.item);
          advancingRef.current = false;

          const neighbors = await adjacentItemIds(db, nextCurrent.item, sortOrder);
          if (activeIdRef.current !== id) return;
          const nextLower = await loadPane(db, neighbors.lowerId);
          if (activeIdRef.current !== id) return;
          setLower(nextLower);
          setPosition(await itemPositionInFeed(db, nextCurrent.item, sortOrder));
          if (activeIdRef.current !== id) return;
          await markReadIfNeeded(nextCurrent.item, nextCurrent);
          return;
        }

        await load(id);
      } finally {
        advancingRef.current = false;
      }
    },
    [db, sortOrder, markReadIfNeeded, load, stopSpeech]
  );

  const openUrl = articleOpenUrl(item);

  const waitForWebViewLoad = useCallback((timeoutMs = 12000) => {
    if (webViewLoadedRef.current) return Promise.resolve(true);
    return new Promise<boolean>((resolve) => {
      const timer = setTimeout(() => {
        webViewLoadWaitersRef.current = webViewLoadWaitersRef.current.filter(
          (waiter) => waiter !== onDone
        );
        resolve(false);
      }, timeoutMs);
      const onDone = (loaded: boolean) => {
        clearTimeout(timer);
        resolve(loaded);
      };
      webViewLoadWaitersRef.current.push(onDone);
    });
  }, []);

  const requestWebViewSpeechText = useCallback((timeoutMs = 8000) => {
    return new Promise<string>((resolve) => {
      const timer = setTimeout(() => {
        webViewTextWaitersRef.current = webViewTextWaitersRef.current.filter(
          (waiter) => waiter !== onText
        );
        resolve('');
      }, timeoutMs);
      const onText = (text: string) => {
        clearTimeout(timer);
        resolve(text);
      };
      webViewTextWaitersRef.current.push(onText);
      webViewRef.current?.injectJavaScript(WEBVIEW_SPEECH_SCRIPT);
    });
  }, []);

  const onWebViewLoadStart = useCallback(() => {
    webViewLoadedRef.current = false;
  }, []);

  const onWebViewLoadEnd = useCallback(() => {
    webViewLoadedRef.current = true;
    const waiters = webViewLoadWaitersRef.current;
    webViewLoadWaitersRef.current = [];
    waiters.forEach((waiter) => waiter(true));
  }, []);

  const onWebViewMessage = useCallback((event: WebViewMessageEvent) => {
    const text = parseWebViewSpeechMessage(event.nativeEvent.data);
    if (text == null) return;
    const waiters = webViewTextWaitersRef.current;
    webViewTextWaitersRef.current = [];
    waiters.forEach((waiter) => waiter(text));
  }, []);

  const resolveSpeechText = useCallback(async () => {
    if (!item || !current) return '';
    const feedText = stripHtml(
      current.bodyHtml || item.content || item.summary || item.title
    );
    if (mode !== 'web' || !openUrl) return feedText;
    try {
      let webText = '';
      if (Platform.OS === 'web') {
        webText = await fetchPageSpeechText(openUrl);
      } else {
        const loaded = await waitForWebViewLoad();
        if (loaded) webText = await requestWebViewSpeechText();
      }
      if (webText.trim()) return webText.replace(/\s+/g, ' ').trim();
    } catch {
      // Fall back to Feed view text when the page cannot be read.
    }
    return feedText;
  }, [
    item,
    current,
    mode,
    openUrl,
    waitForWebViewLoad,
    requestWebViewSpeechText,
  ]);

  const shareArticle = useCallback(() => {
    if (!item) return;
    const title = decodeHtmlEntities(item.title);
    void Share.share({
      message: openUrl ? `${title}\n\n${openUrl}` : title,
      title,
    });
  }, [item, openUrl]);

  const openInAppBrowser = useCallback(() => {
    if (!openUrl) return;
    void WebBrowser.openBrowserAsync(openUrl);
  }, [openUrl]);

  const openSystemBrowser = useCallback(() => {
    if (!openUrl) return;
    void Linking.openURL(openUrl);
  }, [openUrl]);

  const goWeb = useCallback(() => {
    if (!openUrl) return;
    if (mode !== 'web') void stopSpeech();
    setMode('web');
  }, [openUrl, mode, stopSpeech]);

  const goFeed = useCallback(() => {
    if (mode !== 'feed') void stopSpeech();
    setMode('feed');
  }, [mode, stopSpeech]);

  const onDoubleTapArticle = useCallback(() => {
    if (!openUrl) return;
    if (doubleTapAction === 'browser') {
      void Linking.openURL(openUrl);
      return;
    }
    if (doubleTapAction === 'none') return;
    if (mode !== 'web') void stopSpeech();
    setMode('web');
  }, [openUrl, doubleTapAction, mode, stopSpeech]);

  const chunkSpeechText = useCallback((text: string): string[] => {
    const sentences =
      text.match(/[^.!?]+[.!?]+|[^.!?]+$/g)?.map((s) => s.trim()).filter(Boolean) ??
      [text];
    const chunks: string[] = [];
    const maxLen = 180;
    for (const sentence of sentences) {
      if (sentence.length <= maxLen) {
        chunks.push(sentence);
        continue;
      }
      let rest = sentence;
      while (rest.length > maxLen) {
        let cut = rest.lastIndexOf(' ', maxLen);
        if (cut < 40) cut = maxLen;
        chunks.push(rest.slice(0, cut).trim());
        rest = rest.slice(cut).trim();
      }
      if (rest) chunks.push(rest);
    }
    return chunks.length ? chunks : [text];
  }, []);

  const speakFromIndex = useCallback(
    async (startIndex: number) => {
      const Speech = await import('expo-speech');
      const chunks = speechChunksRef.current;
      if (startIndex >= chunks.length) {
        speechArticleIdRef.current = null;
        speechIndexRef.current = 0;
        speechPausedRef.current = false;
        setSpeaking(false);
        setSpeechPaused(false);
        return;
      }

      const lang = speechLangRef.current;
      const language = speechLanguageTag(lang);
      let voice: string | undefined;
      try {
        const voices = await Speech.getAvailableVoicesAsync();
        voice = pickSpeechVoice(voices, lang);
      } catch {
        voice = undefined;
      }

      const speakNext = (index: number) => {
        if (speechPausedRef.current) return;
        if (index >= chunks.length) {
          speechArticleIdRef.current = null;
          speechIndexRef.current = 0;
          setSpeaking(false);
          setSpeechPaused(false);
          return;
        }
        speechIndexRef.current = index;
        Speech.speak(chunks[index], {
          language,
          ...(voice ? { voice } : null),
          onDone: () => {
            if (speechPausedRef.current) return;
            speakNext(index + 1);
          },
          onStopped: () => {
            if (!speechPausedRef.current) {
              setSpeaking(false);
              setSpeechPaused(false);
            }
          },
          onError: () => {
            setSpeaking(false);
            setSpeechPaused(false);
          },
        });
      };

      speakNext(startIndex);
    },
    []
  );

  const openTtsLanguageModal = useCallback(() => {
    if (!item || !current) return;
    void (async () => {
      const text = await resolveSpeechText();
      const detected = detectArticleLanguage(`${item.title} ${text}`, locale);
      setTtsModalLang(
        normalizeSpeechLang(item.feed_tts_language) || detected
      );
      setTtsModalOpen(true);
    })();
  }, [item, current, locale, resolveSpeechText]);

  const startSpeech = useCallback(
    async (language?: string) => {
      if (!item || !current) return;
      const lang = normalizeSpeechLang(language ?? item.feed_tts_language);
      if (!lang) {
        openTtsLanguageModal();
        return;
      }
      try {
        const text = await resolveSpeechText();
        if (!text.trim()) return;
        speechLangRef.current = lang;
        const chunks = chunkSpeechText(text);
        speechChunksRef.current = chunks;
        speechIndexRef.current = 0;
        speechArticleIdRef.current = item.id;
        speechPausedRef.current = false;
        setSpeechPaused(false);
        setSpeaking(true);
        await speakFromIndex(0);
      } catch {
        setSpeaking(false);
        setSpeechPaused(false);
      }
    },
    [item, current, chunkSpeechText, speakFromIndex, openTtsLanguageModal, resolveSpeechText]
  );

  const toggleSpeech = useCallback(() => {
    if (!item || !current) return;
    void (async () => {
      try {
        const Speech = await import('expo-speech');

        // Pause / stop current playback
        if (speaking && !speechPaused) {
          speechPausedRef.current = true;
          setSpeechPaused(true);
          if (Platform.OS === 'android') {
            await Speech.stop();
          } else {
            try {
              await Speech.pause();
            } catch {
              await Speech.stop();
            }
          }
          return;
        }

        // Resume paused playback for the same article
        if (speechPaused && speechArticleIdRef.current === item.id) {
          speechPausedRef.current = false;
          setSpeechPaused(false);
          setSpeaking(true);
          if (Platform.OS === 'android') {
            await speakFromIndex(speechIndexRef.current);
          } else {
            try {
              await Speech.resume();
            } catch {
              await speakFromIndex(speechIndexRef.current);
            }
          }
          return;
        }

        await startSpeech();
      } catch {
        setSpeaking(false);
        setSpeechPaused(false);
      }
    })();
  }, [item, current, speaking, speechPaused, speakFromIndex, startSpeech]);

  useEffect(() => {
    if (!autoSpeakRef.current || !item || !current) return;
    if (item.id !== initialId) return;
    autoSpeakRef.current = false;
    void Promise.resolve().then(() => startSpeech());
  }, [item, current, initialId, startSpeech]);

  useEffect(() => {
    return () => {
      void stopSpeech();
    };
  }, [stopSpeech]);

  const toggleStar = useCallback(() => {
    if (!item) return;
    hapticStar();
    void (async () => {
      const next = !item.is_starred;
      await setItemStarred(db, item.id, next);
      setItem({ ...item, is_starred: next ? 1 : 0 });
    })();
  }, [db, item]);

  const ready = Boolean(item && current);
  const canWeb = Boolean(openUrl);

  const refreshArticleMeta = useCallback(() => {
    const id = activeIdRef.current;
    if (!Number.isFinite(id)) return;
    void getItem(db, id).then((row) => {
      if (!row || activeIdRef.current !== row.id) return;
      setItem((prev) =>
        prev && prev.id === row.id
          ? { ...prev, tag_names: row.tag_names, is_starred: row.is_starred }
          : prev
      );
      setCurrent((prev) =>
        prev && prev.item.id === row.id
          ? {
              ...prev,
              item: {
                ...prev.item,
                tag_names: row.tag_names,
                is_starred: row.is_starred,
              },
            }
          : prev
      );
    });
  }, [db]);

  useFocusEffect(
    useCallback(() => {
      refreshArticleMeta();
    }, [refreshArticleMeta])
  );

  useFocusEffect(
    useCallback(() => {
      setChrome({
        title: item?.feed_title ?? ' ',
        subtitle: ready
          ? t('position', { current: position.current, total: position.total })
          : null,
        leftIcon: 'arrow-back',
        onLeftPress: () => safeBack(),
        right: (
          <>
            <Pressable
              onPress={goWeb}
              style={styles.modeBtn}
              disabled={!ready || !canWeb}
            >
              <Text
                style={[
                  styles.modeText,
                  {
                    color: colors.appBarText,
                    opacity: !ready || !canWeb ? 0.35 : mode === 'web' ? 1 : 0.7,
                  },
                ]}
              >
                {t('web').toUpperCase()}
              </Text>
            </Pressable>
            <Pressable
              onPress={goFeed}
              style={styles.modeBtn}
              disabled={!ready}
            >
              <Text
                style={[
                  styles.modeText,
                  {
                    color: colors.appBarText,
                    opacity: !ready ? 0.35 : mode === 'feed' ? 1 : 0.7,
                  },
                ]}
              >
                {t('feed').toUpperCase()}
              </Text>
            </Pressable>
            <AppBarIconButton
              name="ellipsis-vertical"
              onPress={() => setMenuOpen(true)}
              disabled={!ready}
            />
          </>
        ),
      });
    }, [
      item?.feed_title,
      ready,
      position,
      canWeb,
      mode,
      colors.appBarText,
      setChrome,
      t,
      goWeb,
      goFeed,
    ])
  );

  return (
    <View style={[styles.screen, { backgroundColor: colors.surface }]}>
      {!ready || !item || !current ? (
        <Text style={[styles.loading, { color: colors.textSecondary }]}>{t('loading')}</Text>
      ) : (
        <>
      <View style={styles.body}>
        {mode === 'web' && openUrl ? (
          <WebView
            ref={(node) => {
              webViewRef.current = node;
            }}
            source={{ uri: openUrl }}
            style={styles.webview}
            javaScriptEnabled
            domStorageEnabled
            onLoadStart={onWebViewLoadStart}
            onLoadEnd={onWebViewLoadEnd}
            onMessage={onWebViewMessage}
            onScroll={() => onScrollActivity(true)}
          />
        ) : (
          <ArticlePager
            ref={pagerRef}
            current={current}
            higher={higher}
            lower={lower}
            onNavigate={(id) => void advanceTo(id)}
            onTap={onArticleTap}
            onDoubleTap={
              canWeb && doubleTapAction !== 'none' ? onDoubleTapArticle : undefined
            }
            onScrollActivity={onScrollActivity}
            bottomInset={Math.max(insets.bottom, 8) + 64}
          />
        )}
      </View>

      {item.tag_names ? (
        <Animated.View
          pointerEvents={chromeVisible ? 'box-none' : 'none'}
          style={[
            styles.tagWrap,
            {
              bottom: Math.max(insets.bottom, 8) + 58,
              opacity: chromeOpacity,
            },
          ]}
        >
          <Pressable
            onPress={() => setTagsOpen(true)}
            style={styles.tagPill}
            accessibilityLabel={t('addTag')}
            hitSlop={6}
          >
            <Text
              style={[styles.tagText, { fontSize: 17 + fontSizeStep - 3 }]}
              numberOfLines={1}
            >
              {item.tag_names}
            </Text>
          </Pressable>
        </Animated.View>
      ) : null}

      <Animated.View
        pointerEvents={chromeVisible ? 'box-none' : 'none'}
        style={[
          styles.floatPillWrap,
          {
            bottom: Math.max(insets.bottom, 8) + 58,
            opacity: chromeOpacity,
          },
        ]}
      >
        <View style={styles.floatPill}>
          <Pressable
            onPress={toggleStar}
            style={styles.floatBtn}
            accessibilityLabel={t('star')}
            hitSlop={6}
          >
            <Ionicons
              name={item.is_starred ? 'star' : 'star-outline'}
              size={22}
              color="#fff"
            />
          </Pressable>
        </View>
      </Animated.View>

      <Animated.View
        pointerEvents={chromeVisible ? 'auto' : 'none'}
        style={[
          styles.bottomBar,
          {
            paddingBottom: Math.max(insets.bottom, 8),
            opacity: chromeOpacity,
            transform: [
              {
                translateY: chromeOpacity.interpolate({
                  inputRange: [0, 1],
                  outputRange: [56, 0],
                }),
              },
            ],
          },
        ]}
      >
        <Pressable
          style={styles.sideBtn}
          disabled={!higher || higher.item.id === current.item.id}
          onPress={() => {
            if (!higher || higher.item.id === current.item.id) return;
            if (pagerRef.current) pagerRef.current.goHigher();
            else void advanceTo(higher.item.id);
          }}
        >
          <Ionicons
            name="chevron-back"
            size={22}
            color={
              higher && higher.item.id !== current.item.id
                ? '#fff'
                : 'rgba(255,255,255,0.35)'
            }
          />
        </Pressable>
        <View style={styles.centerCluster}>
          <Pressable
            style={styles.bottomBtn}
            disabled={!canWeb}
            onPress={openInAppBrowser}
            onLongPress={() => {
              hapticContextMenu();
              openSystemBrowser();
            }}
            delayLongPress={350}
          >
            <Ionicons
              name="globe-outline"
              size={22}
              color={canWeb ? '#fff' : 'rgba(255,255,255,0.35)'}
            />
          </Pressable>
          <Pressable style={styles.bottomBtn} onPress={shareArticle}>
            <Ionicons name="share-social-outline" size={22} color="#fff" />
          </Pressable>
          {voiceReading ? (
            <Pressable
              style={styles.bottomBtn}
              onPress={toggleSpeech}
              onLongPress={() => {
                hapticContextMenu();
                void stopSpeech();
                openTtsLanguageModal();
              }}
              delayLongPress={350}
              accessibilityLabel={t('readAloud')}
            >
              <Ionicons
                name={
                  speaking && !speechPaused
                    ? 'pause'
                    : 'volume-medium-outline'
                }
                size={22}
                color="#fff"
              />
            </Pressable>
          ) : null}
        </View>
        <Pressable
          style={styles.sideBtn}
          disabled={!lower || lower.item.id === current.item.id}
          onPress={() => {
            if (!lower || lower.item.id === current.item.id) return;
            if (pagerRef.current) pagerRef.current.goLower();
            else void advanceTo(lower.item.id);
          }}
        >
          <Ionicons
            name="chevron-forward"
            size={22}
            color={
              lower && lower.item.id !== current.item.id
                ? '#fff'
                : 'rgba(255,255,255,0.35)'
            }
          />
        </Pressable>
      </Animated.View>

      <ArticleOverflowMenu
        visible={menuOpen}
        onClose={() => setMenuOpen(false)}
        onOpenFonts={() => setTypeOpen(true)}
        starred={Boolean(item.is_starred)}
        onToggleStar={toggleStar}
        onAddTag={() => setTagsOpen(true)}
      />
      <ArticleTagsModal
        visible={tagsOpen}
        itemId={item.id}
        onClose={() => {
          setTagsOpen(false);
          refreshArticleMeta();
        }}
      />
      <TypographySheet visible={typeOpen} onClose={() => setTypeOpen(false)} />
      <TtsLanguageModal
        key={`${ttsModalOpen ? 'open' : 'closed'}:${ttsModalLang}`}
        visible={ttsModalOpen}
        selected={ttsModalLang}
        onCancel={() => setTtsModalOpen(false)}
        onSave={(language) => {
          if (!item) return;
          void (async () => {
            await setFeedTtsLanguage(db, item.feed_id, language);
            setItem((prev) =>
              prev && prev.id === item.id
                ? { ...prev, feed_tts_language: language }
                : prev
            );
            setTtsModalOpen(false);
            await startSpeech(language);
          })();
        }}
      />
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  loading: {
    marginTop: 40,
    textAlign: 'center',
  },
  modeBtn: {
    paddingHorizontal: 8,
    paddingVertical: 8,
  },
  modeText: {
    fontSize: 13,
    fontWeight: '600',
    letterSpacing: 0.3,
  },
  body: {
    flex: 1,
  },
  webview: {
    flex: 1,
  },
  tagWrap: {
    position: 'absolute',
    left: 16,
    right: 80,
    zIndex: 5,
    minHeight: 48,
    justifyContent: 'center',
    alignItems: 'flex-start',
  },
  tagPill: {
    maxWidth: '100%',
    backgroundColor: 'rgba(0, 0, 0, 0.85)',
    borderRadius: 6,
    paddingHorizontal: 9,
    paddingVertical: 5,
    elevation: 4,
    shadowColor: '#000',
    shadowOpacity: 0.25,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
  },
  tagText: {
    color: '#fff',
  },
  floatPillWrap: {
    position: 'absolute',
    right: 16,
    zIndex: 5,
  },
  floatPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(0, 0, 0, 0.85)',
    borderRadius: 10,
    paddingHorizontal: 6,
    paddingVertical: 4,
    gap: 2,
    elevation: 4,
    shadowColor: '#000',
    shadowOpacity: 0.25,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
  },
  floatBtn: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bottomBar: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 5,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(0, 0, 0, 0.85)',
    paddingTop: 10,
    minHeight: 48,
    paddingHorizontal: 4,
  },
  sideBtn: {
    width: 48,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  centerCluster: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  bottomBtn: {
    width: 48,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
