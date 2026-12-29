import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  FlatList,
  Linking,
  Platform,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { router, useFocusEffect, useLocalSearchParams, type Href } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { AppBar, AppBarIconButton } from '@/components/AppBar';
import { ArticlesFilterPanel } from '@/components/ArticlesFilterPanel';
import { ArticlesListPane } from '@/components/ArticlesListPane';
import { DualPaneWidthModal } from '@/components/DualPaneWidthModal';
import { HeaderItemsModal } from '@/components/HeaderItemsModal';
import { DeleteFeedsModal, useDeleteFeedsProgress } from '@/components/DeleteFeedsModal';
import { FeedEditModal } from '@/components/FeedEditModal';
import { FeedListRow } from '@/components/FeedListRow';
import { FeedLongPressMenu } from '@/components/FeedLongPressMenu';
import { AppSwitch } from '@/components/AppSwitch';
import { EphemeralToast } from '@/components/EphemeralToast';
import { ListOverflowMenu } from '@/components/ListOverflowMenu';
import { ListTypographySheet } from '@/components/ListTypographySheet';
import { MainRowLongPressMenu } from '@/components/MainRowLongPressMenu';
import { MarkReadFab } from '@/components/MarkReadFab';
import { TagEditModal } from '@/components/TagEditModal';
import { SearchHeader } from '@/components/SearchHeader';
import { SubscriptionsMenu } from '@/components/SubscriptionsMenu';
import { WebPullToRefresh } from '@/components/WebPullToRefresh';
import { useLocale } from '@/context/LocaleContext';
import { usePrefs } from '@/context/PrefsContext';
import { useTheme } from '@/context/ThemeContext';
import { listFeeds, totalUnread, updateFeedSettings } from '@/db/feeds';
import {
  countReadInFeed,
  countReadInTag,
  countUnreadInTag,
  countReadStarred,
  countStarredItems,
  countUnreadStarred,
  markAllRead,
  markAllUnread,
  markStarredRead,
  markStarredUnread,
  markTagRead,
  markTagUnread,
} from '@/db/items';
import { listAssignedTags, type AssignedTag } from '@/db/tags';
import type { Feed } from '@/db/types';
import { removeFeed } from '@/services/feedManage';
import { runArticleCleanup } from '@/services/cleanup';
import { findFeedIconFromSite } from '@/services/icons';
import { enqueueUnreadCacheForFeed } from '@/services/itemCache';
import { runMaintenanceCycle } from '@/services/maintenance';
import { refreshAllStaleFeeds } from '@/services/refresh';
import { listLineWidth } from '@/theme/hairline';
import { confirmAction } from '@/utils/confirm';
import { hapticContextMenu } from '@/utils/haptics';
import { isSearchQueryTooShort, trimmedSearchQuery } from '@/utils/searchQuery';
import { isHttpUrl } from '@/utils/urls';

export default function SubscriptionsScreen() {
  const db = useSQLiteContext();
  const { t } = useLocale();
  const { colors, resolved } = useTheme();
  const { width, height } = useWindowDimensions();
  const [filterToast, setFilterToast] = useState<string | null>(null);
  const {
    unreadOnly,
    setUnreadOnly,
    feedSortMode,
    markReadConfirm,
    articleLimitPerFeed,
    cleanupReadAge,
    cleanupUnreadAge,
    keepStarredOnCleanup,
    landscapeDualView,
    dualPaneLeftPercent,
    setDualPaneLeftPercent,
    setLastAutoBackupAt,
    showAllArticles,
    setShowAllArticles,
    showStarredArticles,
    setShowStarredArticles,
    showTags,
    headerShowUnreadOnly,
    headerShowRefresh,
    headerShowSearch,
    headerShowOpenInBrowser,
    ready,
    introCompleted,
  } = usePrefs();
  const params = useLocalSearchParams<{ intro?: string }>();
  const forceIntro = params.intro === '1';
  const dualPane = landscapeDualView && width > height;
  const [feeds, setFeeds] = useState<Feed[]>([]);
  const [allUnread, setAllUnread] = useState(0);
  const [starredCount, setStarredCount] = useState(0);
  const [assignedTags, setAssignedTags] = useState<AssignedTag[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [longPressFeed, setLongPressFeed] = useState<Feed | null>(null);
  const [longPressHasRead, setLongPressHasRead] = useState(false);
  const [longPressTag, setLongPressTag] = useState<AssignedTag | null>(null);
  const [longPressTagUnread, setLongPressTagUnread] = useState(0);
  const [longPressTagHasRead, setLongPressTagHasRead] = useState(false);
  const [longPressStarred, setLongPressStarred] = useState(false);
  const [longPressStarredUnread, setLongPressStarredUnread] = useState(0);
  const [longPressStarredHasRead, setLongPressStarredHasRead] = useState(false);
  const [longPressAllArticles, setLongPressAllArticles] = useState(false);
  const [editFeed, setEditFeed] = useState<Feed | null>(null);
  const { runDelete, modalProps: deleteModalProps } = useDeleteFeedsProgress();
  const [editTag, setEditTag] = useState<AssignedTag | null>(null);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [listFontsOpen, setListFontsOpen] = useState(false);
  const [headerItemsOpen, setHeaderItemsOpen] = useState(false);
  const [subsMenuOpen, setSubsMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedFeedId, setSelectedFeedId] = useState<number | null>(null);
  const [paneWidthOpen, setPaneWidthOpen] = useState(false);

  const load = useCallback(async () => {
    setFeeds(await listFeeds(db, feedSortMode));
    setAllUnread(await totalUnread(db));
    setStarredCount(await countStarredItems(db));
    setAssignedTags(await listAssignedTags(db));
  }, [db, feedSortMode]);

  useEffect(() => {
    if (!ready) return;
    if (forceIntro || !introCompleted) {
      router.replace((forceIntro ? '/intro?intro=1' : '/intro') as Href);
    }
  }, [ready, forceIntro, introCompleted]);

  useFocusEffect(
    useCallback(() => {
      void load();
      void (async () => {
        const result = await runMaintenanceCycle(db, 'focus');
        if (result.backedUpAt != null) setLastAutoBackupAt(result.backedUpAt);
        if (result.synced) await load();
      })();
    }, [load, db, setLastAutoBackupAt])
  );

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await refreshAllStaleFeeds(db, {
        articleLimit: articleLimitPerFeed,
        gateMs: 0,
      });
      await runArticleCleanup(db, {
        cleanupReadAge,
        cleanupUnreadAge,
        keepStarredOnCleanup,
      });
      await load();
    } finally {
      setRefreshing(false);
    }
  }, [
    db,
    load,
    articleLimitPerFeed,
    cleanupReadAge,
    cleanupUnreadAge,
    keepStarredOnCleanup,
  ]);

  const onUnreadOnlyChange = useCallback(
    (value: boolean) => {
      setUnreadOnly(value);
      setFilterToast(
        value ? t('unreadFilterUnreadOnly') : t('unreadFilterAll')
      );
    },
    [setUnreadOnly, t]
  );

  const onFeedLongPress = useCallback(
    (feed: Feed) => {
      hapticContextMenu();
      setLongPressTag(null);
      setLongPressStarred(false);
      setLongPressAllArticles(false);
      void (async () => {
        const readCount = await countReadInFeed(db, feed.id);
        setLongPressHasRead(readCount > 0);
        setLongPressFeed(feed);
      })();
    },
    [db]
  );

  const onTagLongPress = useCallback(
    (tag: AssignedTag) => {
      hapticContextMenu();
      setLongPressFeed(null);
      setLongPressStarred(false);
      setLongPressAllArticles(false);
      void (async () => {
        const [unreadCount, readCount] = await Promise.all([
          countUnreadInTag(db, tag.id),
          countReadInTag(db, tag.id),
        ]);
        setLongPressTagUnread(unreadCount);
        setLongPressTagHasRead(readCount > 0);
        setLongPressTag(tag);
      })();
    },
    [db]
  );

  const onStarredLongPress = useCallback(() => {
    hapticContextMenu();
    setLongPressFeed(null);
    setLongPressTag(null);
    setLongPressAllArticles(false);
    void (async () => {
      const [unreadCount, readCount] = await Promise.all([
        countUnreadStarred(db),
        countReadStarred(db),
      ]);
      setLongPressStarredUnread(unreadCount);
      setLongPressStarredHasRead(readCount > 0);
      setLongPressStarred(true);
    })();
  }, [db]);

  const onAllArticlesLongPress = useCallback(() => {
    hapticContextMenu();
    setLongPressFeed(null);
    setLongPressTag(null);
    setLongPressStarred(false);
    setLongPressAllArticles(true);
  }, []);

  const onUnsubscribe = useCallback(
    async (feed: Feed) => {
      const ok = await confirmAction({
        title: t('deleteFeed'),
        message: t('deleteFeedConfirm', { title: feed.title }),
        confirmLabel: t('delete'),
        cancelLabel: t('cancel'),
        destructive: true,
      });
      if (!ok) return false;
      setEditFeed(null);
      await runDelete([{ id: feed.id, title: feed.title }], (id) =>
        removeFeed(db, id)
      );
      await load();
      return true;
    },
    [db, load, runDelete, t]
  );

  const onMarkFeedRead = useCallback(
    async (feed: Feed) => {
      await markAllRead(db, feed.id);
      await load();
    },
    [db, load]
  );

  const onMarkFeedUnread = useCallback(
    async (feed: Feed) => {
      await markAllUnread(db, feed.id);
      await load();
    },
    [db, load]
  );

  const onMarkTagRead = useCallback(
    async (tag: AssignedTag) => {
      await markTagRead(db, tag.id);
      await load();
    },
    [db, load]
  );

  const onMarkTagUnread = useCallback(
    async (tag: AssignedTag) => {
      await markTagUnread(db, tag.id);
      await load();
    },
    [db, load]
  );

  const onMarkStarredRead = useCallback(async () => {
    await markStarredRead(db);
    await load();
  }, [db, load]);

  const onMarkStarredUnread = useCallback(async () => {
    await markStarredUnread(db);
    await load();
  }, [db, load]);

  const onMarkAllArticlesRead = useCallback(async () => {
    await markAllRead(db, null);
    await load();
  }, [db, load]);

  const hideMainRow = useCallback(
    async (title: string, hide: () => void) => {
      const ok = await confirmAction({
        title,
        message: t('hideOnMainConfirmMessage', { section: t('settingsLook') }),
        confirmLabel: t('confirm'),
        cancelLabel: t('cancel'),
      });
      if (ok) hide();
    },
    [t]
  );

  const closeSearch = useCallback(() => {
    setSearchOpen(false);
    setSearchQuery('');
  }, []);

  const submitSearch = useCallback(() => {
    const q = trimmedSearchQuery(searchQuery);
    if (isSearchQueryTooShort(q)) {
      setFilterToast(t('searchTooShort'));
      return;
    }
    setSearchOpen(false);
    setSearchQuery('');
    if (q) {
      router.push({ pathname: '/articles', params: { q } });
    } else {
      router.push('/articles');
    }
  }, [searchQuery, t]);

  const visibleFeeds = useMemo(
    () => (unreadOnly ? feeds.filter((f) => f.unread_count > 0) : feeds),
    [feeds, unreadOnly]
  );

  const dualPaneFeedId =
    dualPane && !showAllArticles
      ? selectedFeedId != null &&
        visibleFeeds.some((feed) => feed.id === selectedFeedId)
        ? selectedFeedId
        : (visibleFeeds[0]?.id ?? null)
      : selectedFeedId;

  const allMuted = allUnread === 0;
  const starredMuted = starredCount === 0;
  const dualPaneSiteUrl =
    dualPaneFeedId != null
      ? (feeds.find((feed) => feed.id === dualPaneFeedId)?.site_url ?? null)
      : null;
  const allSelected = dualPane && showAllArticles && dualPaneFeedId == null;
  const dualPaneFeedView = dualPane && dualPaneFeedId != null;
  const selectBg = (on: boolean) =>
    on ? (resolved === 'dark' ? '#333333' : '#dddddd') : colors.surface;

  const allArticlesRow = (
    <Pressable
      style={[
        styles.feedRow,
        {
          backgroundColor: selectBg(allSelected || longPressAllArticles),
          borderBottomColor: colors.border,
        },
      ]}
      onPress={() => {
        if (dualPane) {
          setSelectedFeedId(null);
          return;
        }
        router.push('/articles');
      }}
      onLongPress={onAllArticlesLongPress}
    >
      <View style={styles.allIcon}>
        <Ionicons
          name="file-tray-full-outline"
          size={20}
          color={allMuted ? colors.textMuted : colors.textSecondary}
        />
      </View>
      <View style={styles.feedTextCenter}>
        <Text
          style={[
            styles.feedTitle,
            {
              color: allMuted ? colors.textMuted : colors.text,
              fontSize: 16,
            },
          ]}
          numberOfLines={1}
        >
          {t('allArticles').toUpperCase()}
        </Text>
      </View>
      {allUnread > 0 ? (
        <View style={[styles.badge, { backgroundColor: colors.badge }]}>
          <Text style={styles.badgeText}>{allUnread}</Text>
        </View>
      ) : null}
    </Pressable>
  );

  const markedArticlesRow =
    showStarredArticles && starredCount > 0 ? (
      <Pressable
        style={[
          styles.feedRow,
          {
            backgroundColor: selectBg(longPressStarred),
            borderBottomColor: colors.border,
          },
        ]}
        onPress={() => {
          router.push({ pathname: '/articles', params: { starred: '1' } });
        }}
        onLongPress={onStarredLongPress}
      >
        <View style={styles.allIcon}>
          <Ionicons
            name="star"
            size={20}
            color={starredMuted ? colors.textMuted : colors.textSecondary}
          />
        </View>
        <View style={styles.feedTextCenter}>
          <Text
            style={[
              styles.feedTitle,
              {
                color: starredMuted ? colors.textMuted : colors.text,
                fontSize: 16,
              },
            ]}
            numberOfLines={1}
          >
            {t('starredArticles')}
          </Text>
        </View>
        <View style={[styles.badge, { backgroundColor: colors.badge }]}>
          <Text style={styles.badgeText}>{starredCount}</Text>
        </View>
      </Pressable>
    ) : null;

  const tagRows =
    showTags && assignedTags.length > 0
      ? assignedTags.map((tag) => {
          const muted = tag.unread_count === 0;
          return (
            <Pressable
              key={tag.id}
              style={[
                styles.feedRow,
                {
                  backgroundColor: selectBg(longPressTag?.id === tag.id),
                  borderBottomColor: colors.border,
                },
              ]}
              onPress={() => {
                router.push({
                  pathname: '/articles',
                  params: { tagId: String(tag.id) },
                });
              }}
              onLongPress={() => onTagLongPress(tag)}
            >
              <View style={styles.allIcon}>
                <Ionicons
                  name="pricetag"
                  size={20}
                  color={muted ? colors.textMuted : colors.textSecondary}
                />
              </View>
              <View style={styles.feedTextCenter}>
                <Text
                  style={[
                    styles.feedTitle,
                    {
                      color: muted ? colors.textMuted : colors.text,
                      fontSize: 16,
                    },
                  ]}
                  numberOfLines={1}
                >
                  {tag.name}
                </Text>
              </View>
              {tag.unread_count > 0 ? (
                <View style={[styles.badge, { backgroundColor: colors.badge }]}>
                  <Text style={styles.badgeText}>{tag.unread_count}</Text>
                </View>
              ) : null}
            </Pressable>
          );
        })
      : null;

  const list = (
    <FlatList
      data={visibleFeeds}
      keyExtractor={(item) => String(item.id)}
      style={styles.feedList}
      refreshControl={
        Platform.OS === 'web' ? undefined : (
          <RefreshControl refreshing={refreshing} onRefresh={() => void onRefresh()} />
        )
      }
      ListHeaderComponent={tagRows ? <>{tagRows}</> : undefined}
      ListEmptyComponent={
        <Text style={[styles.empty, { color: colors.textSecondary }]}>
          {feeds.length === 0
            ? t('noFeeds')
            : unreadOnly
              ? t('noUnreadArticles')
              : t('noFeeds')}
        </Text>
      }
      renderItem={({ item }) => (
        <FeedListRow
          feed={item}
          selected={
            dualPane
              ? dualPaneFeedId === item.id || longPressFeed?.id === item.id
              : longPressFeed?.id === item.id
          }
          onPress={() => {
            if (dualPane) {
              setSelectedFeedId(item.id);
              return;
            }
            router.push({ pathname: '/articles', params: { feedId: String(item.id) } });
          }}
          onLongPress={() => onFeedLongPress(item)}
        />
      )}
      contentContainerStyle={visibleFeeds.length === 0 ? styles.emptyContainer : undefined}
    />
  );

  if (!ready || forceIntro || !introCompleted) {
    return <View style={[styles.screen, { backgroundColor: colors.background }]} />;
  }

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      {searchOpen ? (
        <SearchHeader
          value={searchQuery}
          onChangeText={setSearchQuery}
          onClose={closeSearch}
          onSubmit={submitSearch}
        />
      ) : (
        <AppBar
          title={t('allArticles')}
          left={
            <Pressable
              onPress={() => router.push('/settings')}
              style={styles.headerIconBtn}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel={t('settings')}
            >
              <View style={styles.headerIconCircle}>
                <Image
                  source={require('../../assets/icon.png')}
                  style={styles.headerIconImage}
                  contentFit="cover"
                />
              </View>
            </Pressable>
          }
          titleCaret
          onTitlePress={() => {
            setMenuOpen(false);
            setSubsMenuOpen(false);
            setFiltersOpen((v) => !v);
          }}
          right={
            <>
              {dualPane ? (
                <Pressable
                  onPress={() => {
                    setFiltersOpen(false);
                    setMenuOpen(false);
                    setSubsMenuOpen(false);
                    setPaneWidthOpen(true);
                  }}
                  style={styles.panePercentBtn}
                  hitSlop={6}
                >
                  <Text style={[styles.panePercentLabel, { color: colors.appBarText }]}>
                    {dualPaneLeftPercent}%
                  </Text>
                </Pressable>
              ) : null}
              {!dualPaneFeedView || headerShowUnreadOnly ? (
                <AppSwitch value={unreadOnly} onValueChange={onUnreadOnlyChange} />
              ) : null}
              {!dualPaneFeedView || headerShowRefresh ? (
                <AppBarIconButton
                  name="refresh"
                  onPress={() => void onRefresh()}
                  spinning={refreshing}
                  disabled={refreshing}
                />
              ) : null}
              {!dualPaneFeedView || headerShowSearch ? (
                <AppBarIconButton
                  name="search"
                  onPress={() => {
                    setFiltersOpen(false);
                    setMenuOpen(false);
                    setSubsMenuOpen(false);
                    setSearchOpen(true);
                  }}
                />
              ) : null}
              {dualPaneFeedView &&
              headerShowOpenInBrowser &&
              dualPaneSiteUrl &&
              isHttpUrl(dualPaneSiteUrl) ? (
                <AppBarIconButton
                  name="globe-outline"
                  accessibilityLabel={t('openInBrowser')}
                  onPress={() => {
                    void Linking.openURL(dualPaneSiteUrl.trim());
                  }}
                />
              ) : null}
              <AppBarIconButton
                name="ellipsis-vertical"
                onPress={() => {
                  setFiltersOpen(false);
                  setSubsMenuOpen(false);
                  setMenuOpen((v) => !v);
                }}
              />
            </>
          }
        />
      )}

      <EphemeralToast message={filterToast} onDismiss={() => setFilterToast(null)} />

      <View style={styles.content}>
        <View
          style={[
            styles.listArea,
            dualPane && styles.listAreaDual,
            { backgroundColor: colors.surface },
          ]}
        >
          <View
            style={
              dualPane
                ? [
                    styles.feedsPane,
                    {
                      width: `${dualPaneLeftPercent}%`,
                      maxWidth: `${dualPaneLeftPercent}%`,
                    },
                  ]
                : styles.feedsFull
            }
          >
            <View style={[styles.sectionHeader, { backgroundColor: colors.section }]}>
              <Pressable
                style={styles.sectionTitleRow}
                onPress={() => {
                  setFiltersOpen(false);
                  setMenuOpen(false);
                  setSubsMenuOpen((v) => !v);
                }}
              >
                <Text style={[styles.sectionTitle, { color: colors.textSecondary }]}>
                  {t('subscriptions')}
                </Text>
                <Ionicons name="caret-down" size={11} color={colors.textSecondary} />
              </Pressable>
              <View style={[styles.sectionDivider, { backgroundColor: colors.border }]} />
              <Pressable onPress={() => router.push('/add')} style={styles.addBtn} hitSlop={6}>
                <Ionicons name="add" size={22} color={colors.textSecondary} />
              </Pressable>
            </View>
            <View style={styles.feedsListWrap}>
              {showAllArticles ? allArticlesRow : null}
              {markedArticlesRow}
              {Platform.OS === 'web' ? (
                <WebPullToRefresh refreshing={refreshing} onRefresh={() => void onRefresh()}>
                  {list}
                </WebPullToRefresh>
              ) : (
                list
              )}
            </View>
          </View>
          {dualPane ? (
            <View
              style={[
                styles.articlesPane,
                { borderLeftColor: colors.paneDivider, backgroundColor: colors.surface },
              ]}
            >
              <ArticlesListPane feedId={dualPaneFeedId} />
            </View>
          ) : null}
        </View>

        {filtersOpen ? (
          <Pressable style={styles.overlayScrim} onPress={() => setFiltersOpen(false)}>
            <Pressable onPress={(e) => e.stopPropagation()}>
              <ArticlesFilterPanel />
            </Pressable>
          </Pressable>
        ) : null}

        <SubscriptionsMenu
          visible={subsMenuOpen}
          onClose={() => setSubsMenuOpen(false)}
          paneWidthPercent={dualPane ? dualPaneLeftPercent : undefined}
        />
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
            await markAllRead(db, null);
            await load();
          })();
        }}
      />

      <ListOverflowMenu
        visible={menuOpen}
        onClose={() => setMenuOpen(false)}
        showAutoSync
        onHeaderItems={
          dualPaneFeedView ? () => setHeaderItemsOpen(true) : undefined
        }
        onOpenInBrowser={
          dualPane &&
          dualPaneFeedId != null &&
          dualPaneSiteUrl &&
          isHttpUrl(dualPaneSiteUrl)
            ? () => {
                void Linking.openURL(dualPaneSiteUrl.trim());
              }
            : undefined
        }
        onOpenFonts={dualPane ? () => setListFontsOpen(true) : undefined}
      />

      <ListTypographySheet
        visible={listFontsOpen}
        onClose={() => setListFontsOpen(false)}
      />

      <FeedLongPressMenu
        feed={longPressFeed}
        hasReadArticles={longPressHasRead}
        onClose={() => setLongPressFeed(null)}
        onEdit={(feed) => setEditFeed(feed)}
        onMarkRead={(feed) => void onMarkFeedRead(feed)}
        onMarkUnread={(feed) => void onMarkFeedUnread(feed)}
      />

      <MainRowLongPressMenu
        visible={longPressTag != null}
        title={longPressTag?.name ?? ''}
        showEdit
        canMarkRead={longPressTagUnread > 0}
        canMarkUnread={longPressTagHasRead}
        onClose={() => setLongPressTag(null)}
        onEdit={() => {
          const tag = longPressTag;
          if (tag) setEditTag(tag);
        }}
        onMarkRead={() => {
          const tag = longPressTag;
          if (tag) void onMarkTagRead(tag);
        }}
        onMarkUnread={() => {
          const tag = longPressTag;
          if (tag) void onMarkTagUnread(tag);
        }}
      />

      <MainRowLongPressMenu
        visible={longPressAllArticles}
        title={t('allArticles')}
        hideLabel={t('hideAllArticlesOnMain')}
        markReadLabel={t('markAllRead')}
        showMarkUnread={false}
        canMarkRead={allUnread > 0}
        canMarkUnread={false}
        onClose={() => setLongPressAllArticles(false)}
        onHide={() => {
          void hideMainRow(t('hideAllArticlesConfirmTitle'), () =>
            setShowAllArticles(false)
          );
        }}
        onMarkRead={() => void onMarkAllArticlesRead()}
        onMarkUnread={() => {}}
      />

      <MainRowLongPressMenu
        visible={longPressStarred}
        title={t('starredArticles')}
        hideLabel={t('hideStarredOnMain')}
        canMarkRead={longPressStarredUnread > 0}
        canMarkUnread={longPressStarredHasRead}
        onClose={() => setLongPressStarred(false)}
        onHide={() => {
          void hideMainRow(t('hideStarredConfirmTitle'), () =>
            setShowStarredArticles(false)
          );
        }}
        onMarkRead={() => void onMarkStarredRead()}
        onMarkUnread={() => void onMarkStarredUnread()}
      />

      {editTag ? (
        <TagEditModal
          key={editTag.id}
          visible
          tagId={editTag.id}
          initialName={editTag.name}
          onClose={() => setEditTag(null)}
          onChanged={() => void load()}
        />
      ) : null}

      <DualPaneWidthModal
        visible={paneWidthOpen}
        value={dualPaneLeftPercent}
        onChange={setDualPaneLeftPercent}
        onClose={() => setPaneWidthOpen(false)}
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
            setEditFeed(null);
            await load();
            if (formatChanged) {
              void enqueueUnreadCacheForFeed(db, feedId);
            }
          })();
        }}
        onFindIcon={async () => {
          if (!editFeed) return 'failed';
          if (!editFeed.site_url) return 'missing_site';
          const ok = await findFeedIconFromSite(db, editFeed.id);
          if (ok) await load();
          return ok ? 'ok' : 'failed';
        }}
        onUnsubscribe={() => {
          if (!editFeed) return;
          void onUnsubscribe(editFeed);
        }}
      />
      <DeleteFeedsModal {...deleteModalProps} />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, overflow: 'hidden' },
  content: {
    flex: 1,
    position: 'relative',
  },
  listArea: {
    flex: 1,
  },
  listAreaDual: {
    flexDirection: 'row',
  },
  feedsFull: {
    flex: 1,
  },
  feedsPane: {
    flexShrink: 0,
    flexDirection: 'column',
  },
  feedsListWrap: {
    flex: 1,
  },
  articlesPane: {
    flex: 1,
    borderLeftWidth: listLineWidth,
  },
  feedList: {
    flex: 1,
  },
  headerIconBtn: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerIconCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  headerIconImage: {
    width: 28,
    height: 28,
    borderRadius: 14,
  },
  panePercentBtn: {
    minWidth: 40,
    height: 40,
    paddingLeft: 6,
    paddingRight: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  panePercentLabel: {
    fontSize: 14,
    fontWeight: '600',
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
    paddingLeft: 16,
    paddingRight: 4,
    paddingVertical: 3,
    minHeight: 36,
    flexDirection: 'row',
    alignItems: 'center',
  },
  sectionTitleRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: '400',
  },
  sectionDivider: {
    width: StyleSheet.hairlineWidth,
    alignSelf: 'stretch',
    marginVertical: 6,
  },
  addBtn: {
    width: 40,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  feedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 8,
    minHeight: 56,
    borderBottomWidth: listLineWidth,
  },
  allIcon: {
    width: 28,
    height: 28,
    borderRadius: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  feedText: { flex: 1 },
  feedTextCenter: {
    flex: 1,
    justifyContent: 'center',
  },
  feedTitle: {
    fontSize: 16,
    fontWeight: '400',
  },
  feedMeta: {
    marginTop: 2,
    fontSize: 12,
  },
  badge: {
    minWidth: 28,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 10,
    alignItems: 'center',
  },
  badgeText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '700',
  },
  empty: {
    marginTop: 40,
    textAlign: 'center',
    paddingHorizontal: 24,
  },
  emptyContainer: { flexGrow: 1 },
});
