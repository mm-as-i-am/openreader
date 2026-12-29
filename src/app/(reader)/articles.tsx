import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Linking,
  Platform,
  Pressable,
  RefreshControl,
  SectionList,
  Share,
  StyleSheet,
  Text,
  View,
  type ListViewToken,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { AppBarIconButton } from '@/components/AppBar';
import { ArticleCardItem } from '@/components/ArticleCardItem';
import { ArticleGridItem } from '@/components/ArticleGridItem';
import { ArticleListItem } from '@/components/ArticleListItem';
import { ArticleLongPressMenu } from '@/components/ArticleLongPressMenu';
import { ArticlesFilterPanel } from '@/components/ArticlesFilterPanel';
import { DeleteFeedsModal, useDeleteFeedsProgress } from '@/components/DeleteFeedsModal';
import { FeedEditModal } from '@/components/FeedEditModal';
import { HeaderItemsModal } from '@/components/HeaderItemsModal';
import { AppSwitch } from '@/components/AppSwitch';
import { AutomationCreateFab } from '@/components/AutomationCreateFab';
import { EphemeralToast } from '@/components/EphemeralToast';
import { ListOverflowMenu } from '@/components/ListOverflowMenu';
import { ListTypographySheet } from '@/components/ListTypographySheet';
import { MarkReadFab } from '@/components/MarkReadFab';
import { SearchHeader } from '@/components/SearchHeader';
import { WebPullToRefresh } from '@/components/WebPullToRefresh';
import { useAppChrome } from '@/context/AppChromeContext';
import { useLocale } from '@/context/LocaleContext';
import { usePrefs } from '@/context/PrefsContext';
import { useTheme } from '@/context/ThemeContext';
import { getFeed, setFeedLoadImages, updateFeedSettings } from '@/db/feeds';
import { listItems, markAllRead, setItemRead, setItemStarred } from '@/db/items';
import { getTag } from '@/db/tags';
import type { Feed, ItemListRow } from '@/db/types';
import { removeFeed } from '@/services/feedManage';
import { findFeedIconFromSite } from '@/services/icons';
import { enqueueUnreadCacheForFeed } from '@/services/itemCache';
import { refreshAllStaleFeeds, refreshFeed } from '@/services/refresh';
import { confirmAction } from '@/utils/confirm';
import { hapticContextMenu, hapticStar } from '@/utils/haptics';
import { safeBack } from '@/utils/navigation';
import { isSearchQueryTooShort, trimmedSearchQuery } from '@/utils/searchQuery';
import { decodeHtmlEntities } from '@/utils/text';
import { isHttpUrl } from '@/utils/urls';

const PAGE_SIZE = 15;

export default function ArticlesScreen() {
  const db = useSQLiteContext();
  const { t } = useLocale();
  const { colors } = useTheme();
  const { setChrome } = useAppChrome();
  const {
    unreadOnly,
    setUnreadOnly,
    detailedList,
    sortOrder,
    markReadConfirm,
    articleLimitPerFeed,
    groupByFeed,
    markReadOnScroll,
    viewMode,
    headerShowUnreadOnly,
    headerShowRefresh,
    headerShowSearch,
    headerShowOpenInBrowser,
  } = usePrefs();
  const params = useLocalSearchParams<{
    feedId?: string;
    q?: string;
    starred?: string;
    tagId?: string;
  }>();
  const feedId = params.feedId ? Number(params.feedId) : null;
  const starredOnly = params.starred === '1';
  const tagId = params.tagId ? Number(params.tagId) : null;
  const tagFilter = tagId != null && Number.isFinite(tagId);
  const routeQuery = typeof params.q === 'string' ? params.q : '';
  const initialQuery = isSearchQueryTooShort(routeQuery) ? '' : routeQuery;

  const [title, setTitle] = useState(
    starredOnly ? t('starredArticles') : t('allArticles')
  );
  const [items, setItems] = useState<ItemListRow[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(true);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [listFontsOpen, setListFontsOpen] = useState(false);
  const [headerItemsOpen, setHeaderItemsOpen] = useState(false);
  const [editFeed, setEditFeed] = useState<Feed | null>(null);
  const { runDelete, modalProps: deleteModalProps } = useDeleteFeedsProgress();
  const [feedShowImages, setFeedShowImages] = useState(true);
  const [siteUrl, setSiteUrl] = useState<string | null>(null);
  const [searchOpen, setSearchOpen] = useState(Boolean(trimmedSearchQuery(routeQuery)));
  const [searchQuery, setSearchQuery] = useState(routeQuery);
  const [appliedQuery, setAppliedQuery] = useState(initialQuery);
  const [filterToast, setFilterToast] = useState<string | null>(
    isSearchQueryTooShort(routeQuery) ? t('searchTooShort') : null
  );
  const [longPressItem, setLongPressItem] = useState<ItemListRow | null>(null);
  const markedRef = useRef<Set<number>>(new Set());
  const markReadOnScrollRef = useRef(markReadOnScroll);
  const itemsCountRef = useRef(0);
  const scrollOffsetRef = useRef(0);
  const listRef = useRef<{
    scrollToOffset?: (params: { offset: number; animated?: boolean }) => void;
  } | null>(null);

  const listQuery = useMemo(
    () => ({
      feedId,
      unreadOnly,
      starredOnly,
      tagId: tagFilter ? tagId : null,
      sortOrder,
      groupByFeed: feedId == null && !starredOnly && !tagFilter && groupByFeed,
      query: appliedQuery,
    }),
    [feedId, unreadOnly, starredOnly, tagFilter, tagId, sortOrder, groupByFeed, appliedQuery]
  );

  const refreshTitle = useCallback(async () => {
    if (starredOnly) {
      setTitle(t('starredArticles'));
      setSiteUrl(null);
    } else if (tagFilter) {
      const tag = await getTag(db, tagId);
      setTitle(tag?.name ?? t('tags'));
      setSiteUrl(null);
    } else if (feedId != null) {
      const feed = await getFeed(db, feedId);
      setTitle(feed?.title ?? t('allArticles'));
      setFeedShowImages(feed ? feed.load_images !== 0 : true);
      setSiteUrl(feed?.site_url ?? null);
    } else {
      setTitle(t('allArticles'));
      setSiteUrl(null);
    }
  }, [db, feedId, starredOnly, tagFilter, tagId, t]);

  useEffect(() => {
    markReadOnScrollRef.current = markReadOnScroll;
    itemsCountRef.current = items.length;
  }, [markReadOnScroll, items.length]);

  const loadInitial = useCallback(async () => {
    await Promise.resolve();
    await refreshTitle();
    const rows = await listItems(db, {
      ...listQuery,
      limit: PAGE_SIZE,
    });
    setItems(rows);
    setHasMore(rows.length >= PAGE_SIZE);
    markedRef.current = new Set();
    scrollOffsetRef.current = 0;
  }, [db, listQuery, refreshTitle]);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      await loadInitial();
      if (cancelled) return;
    })();
    return () => {
      cancelled = true;
    };
  }, [loadInitial]);

  const restoreScroll = useCallback(() => {
    const offset = scrollOffsetRef.current;
    if (offset <= 0) return;
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        listRef.current?.scrollToOffset?.({ offset, animated: false });
      });
    });
  }, []);

  const onListScroll = useCallback((e: NativeSyntheticEvent<NativeScrollEvent>) => {
    scrollOffsetRef.current = e.nativeEvent.contentOffset.y;
  }, []);

  // Soft-reload on focus: keep loaded window size so deep scroll is not collapsed.
  useFocusEffect(
    useCallback(() => {
      const previousCount = itemsCountRef.current;
      if (previousCount === 0) return;

      let cancelled = false;
      const limit = Math.max(PAGE_SIZE, previousCount);
      void (async () => {
        const rows = await listItems(db, {
          ...listQuery,
          limit,
        });
        if (cancelled) return;
        setItems(rows);
        setHasMore(rows.length >= limit);
        restoreScroll();
      })();

      return () => {
        cancelled = true;
      };
    }, [db, listQuery, restoreScroll])
  );

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      if (feedId != null) {
        await refreshFeed(db, feedId, true, articleLimitPerFeed);
      } else {
        await refreshAllStaleFeeds(db, { articleLimit: articleLimitPerFeed, gateMs: 0 });
      }
      await loadInitial();
    } catch {
      // keep existing list
    } finally {
      setRefreshing(false);
    }
  }, [db, feedId, loadInitial, articleLimitPerFeed]);

  const loadMore = useCallback(async () => {
    if (loadingMore || !hasMore || items.length === 0) return;
    setLoadingMore(true);
    try {
      const last = items[items.length - 1];
      const more = await listItems(db, {
        feedId,
        unreadOnly,
        starredOnly,
        tagId: tagFilter ? tagId : null,
        limit: PAGE_SIZE,
        sortOrder,
        groupByFeed: feedId == null && !starredOnly && !tagFilter && groupByFeed,
        query: appliedQuery,
        cursor: { published_at: last.published_at, id: last.id },
      });
      if (more.length) {
        setItems((prev) => [...prev, ...more]);
      }
      setHasMore(more.length >= PAGE_SIZE);
    } finally {
      setLoadingMore(false);
    }
  }, [
    db,
    feedId,
    items,
    loadingMore,
    hasMore,
    unreadOnly,
    starredOnly,
    tagFilter,
    tagId,
    sortOrder,
    groupByFeed,
    appliedQuery,
  ]);

  const openArticle = useCallback((id: number, speak = false) => {
    router.push({
      pathname: '/article/[id]',
      params: speak ? { id: String(id), speak: '1' } : { id: String(id) },
    });
  }, []);

  const patchItem = useCallback((id: number, patch: Partial<ItemListRow>) => {
    setItems((prev) => prev.map((row) => (row.id === id ? { ...row, ...patch } : row)));
  }, []);

  const onToggleStar = useCallback(
    (row: ItemListRow) => {
      hapticStar();
      const next = !row.is_starred;
      void setItemStarred(db, row.id, next).then(() => {
        patchItem(row.id, { is_starred: next ? 1 : 0 });
      });
    },
    [db, patchItem]
  );

  const onToggleRead = useCallback(
    (row: ItemListRow) => {
      const next = !row.is_read;
      void setItemRead(db, row.id, next).then(() => {
        patchItem(row.id, { is_read: next ? 1 : 0 });
      });
    },
    [db, patchItem]
  );

  const onShareArticle = useCallback((row: ItemListRow) => {
    const title = decodeHtmlEntities(row.title);
    const url = row.url && isHttpUrl(row.url) ? row.url : null;
    void Share.share({
      message: url ? `${title}\n\n${url}` : title,
      title,
    });
  }, []);

  const onReadAloud = useCallback(
    (row: ItemListRow) => {
      openArticle(row.id, true);
    },
    [openArticle]
  );

  const closeSearch = useCallback(() => {
    setSearchOpen(false);
    setSearchQuery('');
    setAppliedQuery('');
  }, []);

  const submitSearch = useCallback(() => {
    if (isSearchQueryTooShort(searchQuery)) {
      setFilterToast(t('searchTooShort'));
      return;
    }
    setAppliedQuery(trimmedSearchQuery(searchQuery));
  }, [searchQuery, t]);

  const onViewableItemsChangedRef = useRef(
    ({
      viewableItems: _viewableItems,
      changed: _changed,
    }: {
      viewableItems: ListViewToken[];
      changed: ListViewToken[];
    }) => {}
  );

  useEffect(() => {
    onViewableItemsChangedRef.current = ({
      viewableItems,
      changed,
    }: {
      viewableItems: ListViewToken[];
      changed: ListViewToken[];
    }) => {
      if (!markReadOnScrollRef.current) return;
      const visibleIndexes = viewableItems
        .map((token) => token.index)
        .filter((index): index is number => typeof index === 'number');
      if (visibleIndexes.length === 0) return;
      const topVisible = Math.min(...visibleIndexes);

      for (const token of changed) {
        if (token.isViewable || typeof token.index !== 'number') continue;
        if (token.index >= topVisible) continue;
        const row = token.item as ItemListRow | undefined;
        if (!row || row.is_read || markedRef.current.has(row.id)) continue;
        markedRef.current.add(row.id);
        void setItemRead(db, row.id, true).then(() => {
          setItems((prev) =>
            prev.map((item) =>
              item.id === row.id ? { ...item, is_read: 1 } : item
            )
          );
        });
      }
    };
  }, [db]);

  const onViewableItemsChanged = useCallback(
    (info: { viewableItems: ListViewToken[]; changed: ListViewToken[] }) => {
      onViewableItemsChangedRef.current(info);
    },
    []
  );

  const viewabilityConfig = useMemo(
    () => ({
      itemVisiblePercentThreshold: 60,
    }),
    []
  );

  const sections = useMemo(() => {
    if (!groupByFeed || feedId != null || tagFilter) return null;
    const map = new Map<string, ItemListRow[]>();
    for (const item of items) {
      const key = item.feed_title;
      const list = map.get(key) ?? [];
      list.push(item);
      map.set(key, list);
    }
    return [...map.entries()].map(([sectionTitle, data]) => ({
      title: sectionTitle,
      data,
    }));
  }, [items, groupByFeed, feedId, tagFilter]);

  const renderItem = useCallback(
    ({ item }: { item: ItemListRow }) => {
      const highlighted = longPressItem?.id === item.id;
      const onLongPress = () => {
        hapticContextMenu();
        setLongPressItem(item);
      };
      if (viewMode === 'grid') {
        return (
          <ArticleGridItem
            item={item}
            highlighted={highlighted}
            onPress={() => openArticle(item.id)}
            onLongPress={onLongPress}
          />
        );
      }
      if (viewMode === 'cards') {
        return (
          <ArticleCardItem
            item={item}
            showFeedTitle={feedId == null}
            highlighted={highlighted}
            onPress={() => openArticle(item.id)}
            onLongPress={onLongPress}
          />
        );
      }
      return (
        <ArticleListItem
          item={item}
          detailed={detailedList}
          showFeedTitle={feedId == null}
          highlighted={highlighted}
          onPress={() => openArticle(item.id)}
          onLongPress={onLongPress}
        />
      );
    },
    [viewMode, detailedList, openArticle, longPressItem, feedId]
  );

  const onUnreadOnlyChange = useCallback(
    (value: boolean) => {
      setUnreadOnly(value);
      setFilterToast(
        value ? t('unreadFilterUnreadOnly') : t('unreadFilterAll')
      );
    },
    [setUnreadOnly, t]
  );

  useFocusEffect(
    useCallback(() => {
      if (searchOpen) {
        setChrome({
          title: '',
          visible: false,
          onLeftPress: () => safeBack(),
        });
        return;
      }
      setChrome({
        title,
        leftIcon: 'arrow-back',
        onLeftPress: () => safeBack(),
        titleCaret: true,
        onTitlePress: () => {
          setMenuOpen(false);
          setFiltersOpen((v) => !v);
        },
        titleStyle: styles.listTitle,
        right: (
          <>
            {feedId == null || headerShowUnreadOnly ? (
              <AppSwitch value={unreadOnly} onValueChange={onUnreadOnlyChange} />
            ) : null}
            {feedId == null || headerShowRefresh ? (
              <AppBarIconButton
                name="refresh"
                onPress={() => void onRefresh()}
                spinning={refreshing}
                disabled={refreshing}
              />
            ) : null}
            {feedId == null || headerShowSearch ? (
              <AppBarIconButton
                name="search"
                onPress={() => {
                  setFiltersOpen(false);
                  setMenuOpen(false);
                  setSearchOpen(true);
                }}
              />
            ) : null}
            {feedId != null &&
            headerShowOpenInBrowser &&
            siteUrl &&
            isHttpUrl(siteUrl) ? (
              <AppBarIconButton
                name="globe-outline"
                accessibilityLabel={t('openInBrowser')}
                onPress={() => {
                  void Linking.openURL(siteUrl.trim());
                }}
              />
            ) : null}
            <AppBarIconButton
              name="ellipsis-vertical"
              onPress={() => {
                setFiltersOpen(false);
                setMenuOpen((v) => !v);
              }}
            />
          </>
        ),
      });
    }, [
      searchOpen,
      title,
      unreadOnly,
      onUnreadOnlyChange,
      onRefresh,
      refreshing,
      setChrome,
      feedId,
      siteUrl,
      t,
      headerShowUnreadOnly,
      headerShowRefresh,
      headerShowSearch,
      headerShowOpenInBrowser,
    ])
  );

  const listProps = {
    keyExtractor: (item: ItemListRow) => String(item.id),
    onEndReached: () => void loadMore(),
    onEndReachedThreshold: 0.4,
    onViewableItemsChanged,
    viewabilityConfig,
    onScroll: onListScroll,
    scrollEventThrottle: 16,
    ListEmptyComponent: (
      <Text style={[styles.empty, { color: colors.textSecondary }]}>
        {appliedQuery.trim()
          ? t('noArticleMatches')
          : unreadOnly
            ? t('noUnreadArticles')
            : t('noArticles')}
      </Text>
    ),
    ListFooterComponent: loadingMore ? (
      <View style={styles.loadMoreFooter}>
        <ActivityIndicator color={colors.primary} />
      </View>
    ) : undefined,
    refreshControl:
      Platform.OS === 'web' ? undefined : (
        <RefreshControl refreshing={refreshing} onRefresh={() => void onRefresh()} />
      ),
  };

  const bindListRef = useCallback((node: unknown) => {
    listRef.current = node as {
      scrollToOffset?: (params: { offset: number; animated?: boolean }) => void;
    } | null;
  }, []);

  const listBody =
    viewMode === 'grid' ? (
      <FlatList
        {...listProps}
        ref={bindListRef}
        data={items}
        numColumns={2}
        renderItem={renderItem}
        key="grid"
      />
    ) : sections ? (
      <SectionList
        {...listProps}
        ref={bindListRef}
        sections={sections}
        key="sections"
        renderItem={renderItem}
        renderSectionHeader={({ section }) => (
          <Text
            style={[
              styles.sectionHeader,
              { backgroundColor: colors.section, color: colors.textSecondary },
            ]}
          >
            {section.title}
          </Text>
        )}
      />
    ) : (
      <FlatList
        {...listProps}
        ref={bindListRef}
        data={items}
        renderItem={renderItem}
        key={viewMode}
        contentContainerStyle={
          viewMode === 'cards' ? { paddingVertical: 6 } : undefined
        }
      />
    );

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      {searchOpen ? (
        <SearchHeader
          value={searchQuery}
          onChangeText={setSearchQuery}
          onClose={closeSearch}
          onSubmit={submitSearch}
          placeholder={feedId != null ? t('searchInThisFeed') : undefined}
        />
      ) : null}

      <EphemeralToast message={filterToast} onDismiss={() => setFilterToast(null)} />

      <View style={styles.content}>
        <View style={styles.listArea}>
          {Platform.OS === 'web' ? (
            <WebPullToRefresh refreshing={refreshing} onRefresh={() => void onRefresh()}>
              {listBody}
            </WebPullToRefresh>
          ) : (
            listBody
          )}
        </View>

        {filtersOpen ? (
          <Pressable
            style={styles.overlayScrim}
            onPress={() => setFiltersOpen(false)}
          >
            <Pressable onPress={(e) => e.stopPropagation()}>
              <ArticlesFilterPanel />
            </Pressable>
          </Pressable>
        ) : null}
      </View>

      <MarkReadFab
        onMarkAllRead={() => {
          void (async () => {
            if (markReadConfirm) {
              const ok = await confirmAction({
                title: t('markAllReadConfirmTitle'),
                message: t('markAllReadConfirmMessage'),
                confirmLabel: t('confirm'),
                cancelLabel: t('cancel'),
              });
              if (!ok) return;
            }
            await markAllRead(db, feedId);
            safeBack();
          })();
        }}
      />

      {appliedQuery.trim() ? <AutomationCreateFab query={appliedQuery.trim()} /> : null}

      <ListOverflowMenu
        visible={menuOpen}
        onClose={() => setMenuOpen(false)}
        showImagesToggle
        showTags={tagFilter}
        feedShowImages={feedId != null ? feedShowImages : undefined}
        onToggleFeedShowImages={
          feedId != null
            ? () => {
                void (async () => {
                  const next = !feedShowImages;
                  setFeedShowImages(next);
                  await setFeedLoadImages(db, feedId, next);
                  await loadInitial();
                })();
              }
            : undefined
        }
        onHeaderItems={
          feedId != null ? () => setHeaderItemsOpen(true) : undefined
        }
        onOpenInBrowser={
          feedId != null && siteUrl && isHttpUrl(siteUrl)
            ? () => {
                void Linking.openURL(siteUrl.trim());
              }
            : undefined
        }
        onEditFeed={
          feedId != null
            ? () => {
                void (async () => {
                  const feed = await getFeed(db, feedId);
                  if (feed) setEditFeed(feed);
                })();
              }
            : undefined
        }
        onOpenFonts={() => setListFontsOpen(true)}
      />

      <ListTypographySheet
        visible={listFontsOpen}
        onClose={() => setListFontsOpen(false)}
      />

      <HeaderItemsModal
        visible={headerItemsOpen}
        onClose={() => setHeaderItemsOpen(false)}
      />

      <FeedEditModal
        feed={editFeed}
        onClose={() => setEditFeed(null)}
        onSave={(input) => {
          if (!editFeed) return;
          void (async () => {
            const feedId = editFeed.id;
            const formatChanged = editFeed.offline_format !== input.offline_format;
            await updateFeedSettings(db, feedId, input);
            setFeedShowImages(input.load_images);
            setEditFeed(null);
            await loadInitial();
            if (formatChanged) {
              void enqueueUnreadCacheForFeed(db, feedId);
            }
          })();
        }}
        onFindIcon={async () => {
          if (!editFeed) return 'failed';
          if (!editFeed.site_url) return 'missing_site';
          const ok = await findFeedIconFromSite(db, editFeed.id);
          if (ok) await loadInitial();
          return ok ? 'ok' : 'failed';
        }}
        onUnsubscribe={() => {
          if (!editFeed) return;
          void (async () => {
            const ok = await confirmAction({
              title: t('deleteFeed'),
              message: t('deleteFeedConfirm', { title: editFeed.title }),
              confirmLabel: t('delete'),
              cancelLabel: t('cancel'),
              destructive: true,
            });
            if (!ok) return;
            const feedIdToDelete = editFeed.id;
            const feedTitle = editFeed.title;
            setEditFeed(null);
            await runDelete([{ id: feedIdToDelete, title: feedTitle }], (id) =>
              removeFeed(db, id)
            );
            safeBack();
          })();
        }}
      />

      <DeleteFeedsModal {...deleteModalProps} />

      <ArticleLongPressMenu
        item={longPressItem}
        onClose={() => setLongPressItem(null)}
        onToggleStar={onToggleStar}
        onReadAloud={onReadAloud}
        onToggleRead={onToggleRead}
        onShare={onShareArticle}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, overflow: 'hidden' },
  listTitle: {
    fontSize: 17,
    fontWeight: '400',
  },
  content: {
    flex: 1,
    position: 'relative',
  },
  listArea: {
    flex: 1,
  },
  overlayScrim: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    zIndex: 10,
    elevation: 10,
  },
  sectionHeader: {
    paddingHorizontal: 16,
    minHeight: 36,
    lineHeight: 36,
    fontWeight: '700',
    fontSize: 13,
  },
  empty: {
    marginTop: 40,
    textAlign: 'center',
  },
  loadMoreFooter: {
    paddingVertical: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
