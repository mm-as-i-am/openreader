import { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSQLiteContext } from 'expo-sqlite';
import * as DocumentPicker from 'expo-document-picker';
import { Ionicons } from '@expo/vector-icons';
import { AppBar } from '@/components/AppBar';
import { AppTextInput } from '@/components/AppTextInput';
import { EphemeralToast } from '@/components/EphemeralToast';
import { OpmlImportModal, useOpmlImport } from '@/components/OpmlImportModal';
import { useLocale } from '@/context/LocaleContext';
import { useTheme } from '@/context/ThemeContext';
import { getFeedByUrl, listFeeds } from '@/db/feeds';
import { searchFeedly, type FeedlySearchResult } from '@/services/feedly';
import { subscribeToFeed } from '@/services/refresh';
import { readPickedDocumentText } from '@/utils/pickedFile';
import {
  buildTopicFeedSuggestions,
  type TopicFeedSource,
  type TopicFeedSuggestion,
} from '@/services/topicFeeds';
import { safeBack } from '@/utils/navigation';
import { isSearchQueryTooShort, trimmedSearchQuery } from '@/utils/searchQuery';
import { isHttpUrl } from '@/utils/urls';

type KeywordRow =
  | { kind: 'result'; result: FeedlySearchResult; subscribed: boolean }
  | { kind: 'direct'; feedUrl: string; title: string; subscribed: boolean };

type TopicRow = TopicFeedSuggestion & { subscribed: boolean };

function TopicIcon(_props: { source: TopicFeedSource }) {
  return (
    <View style={[styles.brandIcon, { backgroundColor: '#ECEFF1' }]}>
      <Ionicons name="newspaper-outline" size={18} color="#546E7A" />
      <Text style={styles.googleG}>G</Text>
    </View>
  );
}

export default function AddFeedScreen() {
  const db = useSQLiteContext();
  const { t, locale } = useLocale();
  const { colors } = useTheme();

  const [query, setQuery] = useState('');
  const [topic, setTopic] = useState('');
  const [loading, setLoading] = useState(false);
  const [opmlBusy, setOpmlBusy] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [rows, setRows] = useState<KeywordRow[]>([]);
  const [topicRows, setTopicRows] = useState<TopicRow[]>([]);
  const [busyUrl, setBusyUrl] = useState<string | null>(null);
  const { startImport, modalProps } = useOpmlImport();

  const subscribedUrls = useCallback(async () => {
    const feeds = await listFeeds(db);
    return new Set(feeds.map((f) => f.feed_url));
  }, [db]);

  const onSearch = useCallback(async () => {
    const trimmed = trimmedSearchQuery(query);
    if (!trimmed) {
      setToast(t('emptySearch'));
      setRows([]);
      return;
    }
    if (isSearchQueryTooShort(trimmed)) {
      setToast(t('searchTooShort'));
      setRows([]);
      return;
    }

    setLoading(true);
    setToast(null);
    setTopicRows([]);
    try {
      const known = await subscribedUrls();
      if (isHttpUrl(trimmed)) {
        const existing = await getFeedByUrl(db, trimmed);
        setRows([
          {
            kind: 'direct',
            feedUrl: trimmed,
            title: trimmed,
            subscribed: Boolean(existing) || known.has(trimmed),
          },
        ]);
      } else {
        const results = await searchFeedly(trimmed, locale);
        if (!results.length) {
          setRows([]);
          setToast(t('noSearchResults'));
        } else {
          setRows(
            results.map((result) => ({
              kind: 'result' as const,
              result,
              subscribed: known.has(result.feedUrl),
            }))
          );
        }
      }
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'search_failed';
      setRows([]);
      if (msg === 'rate_limited') setToast(t('rateLimited'));
      else setToast(t('searchFailed'));
    } finally {
      setLoading(false);
    }
  }, [db, locale, query, subscribedUrls, t]);

  const onTopicSearch = useCallback(async () => {
    const trimmed = trimmedSearchQuery(topic);
    if (!trimmed) {
      setToast(t('emptyTopic'));
      setTopicRows([]);
      return;
    }
    if (isSearchQueryTooShort(trimmed)) {
      setToast(t('searchTooShort'));
      setTopicRows([]);
      return;
    }
    setToast(null);
    setRows([]);
    const known = await subscribedUrls();
    setTopicRows(
      buildTopicFeedSuggestions(trimmed).map((s) => ({
        ...s,
        subscribed: known.has(s.feedUrl),
      }))
    );
  }, [subscribedUrls, t, topic]);

  const onSubscribe = useCallback(
    async (feedUrl: string, iconUrl?: string | null) => {
      setBusyUrl(feedUrl);
      setToast(null);
      try {
        await subscribeToFeed(db, feedUrl, iconUrl);
        setRows((prev) =>
          prev.map((row) => {
            const url = row.kind === 'direct' ? row.feedUrl : row.result.feedUrl;
            return url === feedUrl ? { ...row, subscribed: true } : row;
          })
        );
        setTopicRows((prev) =>
          prev.map((row) =>
            row.feedUrl === feedUrl ? { ...row, subscribed: true } : row
          )
        );
      } catch (e) {
        const msg = e instanceof Error ? e.message : 'fetch_failed';
        if (msg === 'invalid_feed') setToast(t('invalidFeed'));
        else setToast(t('fetchFailed'));
      } finally {
        setBusyUrl(null);
      }
    },
    [db, t]
  );

  const onImportOpml = useCallback(async () => {
    setOpmlBusy(true);
    setToast(null);
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: ['text/xml', 'application/xml', 'application/octet-stream', '*/*'],
        copyToCacheDirectory: true,
      });
      if (result.canceled || !result.assets?.[0]) return;
      await startImport(() => readPickedDocumentText(result.assets[0]));
    } catch {
      await startImport(async () => {
        throw new Error('opml_failed');
      });
    } finally {
      setOpmlBusy(false);
    }
  }, [startImport]);

  const renderSubscribeButton = (feedUrl: string, subscribed: boolean, iconUrl?: string | null) => {
    const busy = busyUrl === feedUrl;
    return (
      <Pressable
        disabled={subscribed || busy}
        onPress={() => void onSubscribe(feedUrl, iconUrl)}
        style={[styles.action, { backgroundColor: colors.accent }]}
      >
        {busy ? (
          <ActivityIndicator color="#fff" size="small" />
        ) : (
          <Ionicons name={subscribed ? 'checkmark' : 'add'} size={22} color="#fff" />
        )}
      </Pressable>
    );
  };

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <AppBar
        title={t('addSubscription')}
        leftIcon="arrow-back"
        onLeftPress={() => safeBack()}
      />

      <ScrollView
        contentContainerStyle={styles.scroll}
        keyboardShouldPersistTaps="handled"
      >
        <View style={[styles.card, { backgroundColor: colors.surface }]}>
          <View style={styles.searchRow}>
            <AppTextInput
              value={query}
              onChangeText={setQuery}
              placeholder={t('keywordOrUrl')}
              placeholderTextColor={colors.textMuted}
              autoCapitalize="none"
              autoCorrect={false}
              style={[styles.input, { color: colors.text, borderBottomColor: colors.border }]}
              onSubmitEditing={() => void onSearch()}
              returnKeyType="search"
            />
            <Pressable
              style={[styles.searchBtn, { backgroundColor: colors.primary }]}
              onPress={() => void onSearch()}
            >
              <Text style={styles.searchBtnText}>{t('search').toUpperCase()}</Text>
            </Pressable>
          </View>

          {loading ? (
            <ActivityIndicator style={{ marginVertical: 16 }} color={colors.primary} />
          ) : null}

          {rows.map((item) => {
            const title = item.kind === 'direct' ? item.title : item.result.title;
            const feedUrl = item.kind === 'direct' ? item.feedUrl : item.result.feedUrl;
            const subtitle =
              item.kind === 'direct'
                ? item.feedUrl
                : item.result.website || item.result.feedUrl;
            const iconUrl = item.kind === 'result' ? item.result.iconUrl : null;
            return (
              <View
                key={feedUrl}
                style={[styles.resultRow, { borderBottomColor: colors.border }]}
              >
                <Ionicons name="logo-rss" size={22} color={colors.textMuted} />
                <View style={styles.resultText}>
                  <Text style={[styles.resultTitle, { color: colors.text }]} numberOfLines={1}>
                    {title}
                  </Text>
                  <Text style={[styles.resultUrl, { color: colors.textSecondary }]} numberOfLines={1}>
                    {subtitle}
                  </Text>
                </View>
                {renderSubscribeButton(feedUrl, item.subscribed, iconUrl)}
              </View>
            );
          })}
        </View>

        <View style={[styles.section, { backgroundColor: colors.surface }]}>
          <View style={styles.sectionPad}>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>
              {t('topicTrackingTitle')}
            </Text>
            <Text style={[styles.sectionDesc, { color: colors.textSecondary }]}>
              {t('topicTrackingDescription')}
            </Text>
            <View style={styles.searchRowFlush}>
              <AppTextInput
                value={topic}
                onChangeText={setTopic}
                placeholder={t('topicPlaceholder')}
                placeholderTextColor={colors.textMuted}
                autoCapitalize="none"
                autoCorrect={false}
                style={[styles.input, { color: colors.text, borderBottomColor: colors.border }]}
                onSubmitEditing={() => void onTopicSearch()}
                returnKeyType="search"
              />
              <Pressable
                style={[styles.searchBtn, { backgroundColor: colors.primary }]}
                onPress={() => void onTopicSearch()}
              >
                <Text style={styles.searchBtnText}>{t('search').toUpperCase()}</Text>
              </Pressable>
            </View>
          </View>

          {topicRows.map((item) => (
            <View
              key={item.feedUrl}
              style={[styles.resultRow, { borderBottomColor: colors.border }]}
            >
              <TopicIcon source={item.source} />
              <View style={styles.resultText}>
                <Text style={[styles.resultTitle, { color: colors.text }]} numberOfLines={1}>
                  {item.title}
                </Text>
                <Text style={[styles.resultUrl, { color: colors.textSecondary }]} numberOfLines={1}>
                  {item.feedUrl}
                </Text>
              </View>
              {renderSubscribeButton(item.feedUrl, item.subscribed)}
            </View>
          ))}
        </View>

        <View style={[styles.section, { backgroundColor: colors.surface }]}>
          <View style={styles.sectionPad}>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>
              {t('opmlImportTitle')}
            </Text>
            <Text style={[styles.sectionDesc, { color: colors.textSecondary }]}>
              {t('opmlImportDescription')}
            </Text>
            <Pressable
              style={[styles.opmlBtn, { backgroundColor: colors.primary }]}
              onPress={() => void onImportOpml()}
              disabled={opmlBusy}
            >
              {opmlBusy ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Text style={styles.opmlBtnText}>{t('opmlImport').toUpperCase()}</Text>
              )}
            </Pressable>
          </View>
        </View>

        {Platform.OS === 'web' ? <View style={{ height: 24 }} /> : null}
      </ScrollView>
      <EphemeralToast message={toast} onDismiss={() => setToast(null)} />
      <OpmlImportModal {...modalProps} />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  scroll: {
    paddingBottom: 32,
  },
  card: {
    paddingTop: 8,
  },
  section: {
    marginTop: 12,
    paddingTop: 16,
    paddingBottom: 8,
  },
  sectionPad: {
    paddingHorizontal: 16,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '700',
    marginBottom: 6,
  },
  sectionDesc: {
    fontSize: 13,
    lineHeight: 18,
    marginBottom: 14,
  },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  searchRowFlush: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 4,
  },
  input: {
    flex: 1,
    borderBottomWidth: 1,
    fontSize: 16,
    paddingVertical: 8,
  },
  searchBtn: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 4,
  },
  searchBtnText: {
    color: '#fff',
    fontWeight: '700',
    fontSize: 13,
  },
  resultRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  resultText: { flex: 1 },
  resultTitle: {
    fontSize: 15,
    fontWeight: '600',
  },
  resultUrl: {
    marginTop: 2,
    fontSize: 12,
  },
  action: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandIcon: {
    width: 36,
    height: 36,
    borderRadius: 4,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  googleG: {
    position: 'absolute',
    left: 2,
    bottom: 1,
    fontSize: 10,
    fontWeight: '800',
    color: '#4285F4',
  },
  opmlBtn: {
    marginTop: 4,
    paddingVertical: 14,
    borderRadius: 4,
    alignItems: 'center',
  },
  opmlBtnText: {
    color: '#fff',
    fontWeight: '700',
    fontSize: 14,
    letterSpacing: 0.4,
  },
});
