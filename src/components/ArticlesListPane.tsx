import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  RefreshControl,
  Share,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { ArticleCardItem } from '@/components/ArticleCardItem';
import { ArticleGridItem } from '@/components/ArticleGridItem';
import { ArticleListItem } from '@/components/ArticleListItem';
import { ArticleLongPressMenu } from '@/components/ArticleLongPressMenu';
import { useLocale } from '@/context/LocaleContext';
import { usePrefs } from '@/context/PrefsContext';
import { useTheme } from '@/context/ThemeContext';
import { listItems, setItemRead, setItemStarred } from '@/db/items';
import type { ItemListRow } from '@/db/types';
import { refreshFeed } from '@/services/refresh';
import { hapticContextMenu, hapticStar } from '@/utils/haptics';
import { decodeHtmlEntities } from '@/utils/text';
import { isHttpUrl } from '@/utils/urls';

const PAGE_SIZE = 15;

type Props = {
  feedId: number | null;
};

/** Compact article list for landscape dual-pane (no app bar). */
export function ArticlesListPane({ feedId }: Props) {
  const db = useSQLiteContext();
  const { t } = useLocale();
  const { colors } = useTheme();
  const { unreadOnly, detailedList, sortOrder, viewMode, articleLimitPerFeed } =
    usePrefs();
  const [items, setItems] = useState<ItemListRow[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(true);
  const [longPressItem, setLongPressItem] = useState<ItemListRow | null>(null);

  const loadInitial = useCallback(async () => {
    await Promise.resolve();
    if (feedId == null) {
      setItems([]);
      setHasMore(false);
      return;
    }
    const rows = await listItems(db, {
      feedId,
      unreadOnly,
      limit: PAGE_SIZE,
      sortOrder,
    });
    setItems(rows);
    setHasMore(rows.length >= PAGE_SIZE);
  }, [db, feedId, unreadOnly, sortOrder]);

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

  const onRefresh = useCallback(async () => {
    if (feedId == null) return;
    setRefreshing(true);
    try {
      await refreshFeed(db, feedId, true, articleLimitPerFeed);
      await loadInitial();
    } finally {
      setRefreshing(false);
    }
  }, [db, feedId, articleLimitPerFeed, loadInitial]);

  const loadMore = useCallback(async () => {
    if (loadingMore || !hasMore || items.length === 0 || feedId == null) return;
    setLoadingMore(true);
    try {
      const last = items[items.length - 1];
      const more = await listItems(db, {
        feedId,
        unreadOnly,
        limit: PAGE_SIZE,
        sortOrder,
        cursor: { published_at: last.published_at, id: last.id },
      });
      if (more.length) setItems((prev) => [...prev, ...more]);
      setHasMore(more.length >= PAGE_SIZE);
    } finally {
      setLoadingMore(false);
    }
  }, [db, feedId, items, loadingMore, hasMore, unreadOnly, sortOrder]);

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

  const onShare = useCallback((row: ItemListRow) => {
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

  if (feedId == null) {
    return (
      <View style={[styles.emptyWrap, { backgroundColor: colors.surface }]}>
        <Text style={{ color: colors.textSecondary, textAlign: 'center' }}>
          {t('landscapeDualHint')}
        </Text>
      </View>
    );
  }

  const renderItem = ({ item }: { item: ItemListRow }) => {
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
          showFeedTitle={false}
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
        showFeedTitle={false}
        highlighted={highlighted}
        onPress={() => openArticle(item.id)}
        onLongPress={onLongPress}
      />
    );
  };

  return (
    <>
      <FlatList
        style={{ flex: 1, backgroundColor: colors.surface }}
        data={items}
        keyExtractor={(item) => String(item.id)}
        renderItem={renderItem}
        numColumns={viewMode === 'grid' ? 2 : 1}
        key={viewMode}
        onEndReached={() => void loadMore()}
        onEndReachedThreshold={0.4}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={() => void onRefresh()} />
        }
        ListEmptyComponent={
          <Text style={[styles.empty, { color: colors.textSecondary }]}>
            {unreadOnly ? t('noUnreadArticles') : t('noArticles')}
          </Text>
        }
        ListFooterComponent={
          loadingMore ? (
            <View style={styles.footer}>
              <ActivityIndicator color={colors.primary} />
            </View>
          ) : undefined
        }
      />
      <ArticleLongPressMenu
        item={longPressItem}
        onClose={() => setLongPressItem(null)}
        onToggleStar={onToggleStar}
        onReadAloud={onReadAloud}
        onToggleRead={onToggleRead}
        onShare={onShare}
      />
    </>
  );
}

const styles = StyleSheet.create({
  emptyWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  empty: {
    marginTop: 40,
    textAlign: 'center',
  },
  footer: {
    paddingVertical: 16,
    alignItems: 'center',
  },
});
