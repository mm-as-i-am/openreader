import type { SQLiteDatabase } from 'expo-sqlite';
import type { ItemCursor, ItemDetail, ItemListRow, SortOrder } from './types';
import { recountUnread } from './feeds';
import { purgeItemCache, purgeItemCaches } from './media';
import { TAG_NAMES_SELECT, itemHasTags } from './tags';
import { likePattern, parseSearchTerms, SEARCH_TERM_SQL } from '@/utils/searchQuery';

const LIST_SELECT = `
  SELECT
    items.id,
    items.feed_id,
    items.title,
    items.url,
    items.author,
    items.summary,
    items.image_url,
    (
      SELECT local_path FROM item_media
      WHERE item_media.item_id = items.id AND item_media.kind = 'thumb'
      LIMIT 1
    ) AS image_path,
    items.published_at,
    items.is_read,
    items.is_starred,
    ${TAG_NAMES_SELECT} AS tag_names,
    feeds.title AS feed_title,
    feeds.load_images AS feed_load_images,
    feeds.offline_format AS feed_offline_format,
    feeds.view_format AS feed_view_format,
    feeds.tts_language AS feed_tts_language
  FROM items
  INNER JOIN feeds ON feeds.id = items.feed_id
`;

export type ListItemsOptions = {
  feedId?: number | null;
  unreadOnly?: boolean;
  starredOnly?: boolean;
  tagId?: number | null;
  limit?: number;
  cursor?: ItemCursor | null;
  sortOrder?: SortOrder;
  groupByFeed?: boolean;
  query?: string | null;
};

function orderClause(sortOrder: SortOrder, groupByFeed: boolean): string {
  const pub =
    sortOrder === 'oldest'
      ? 'items.published_at ASC, items.id ASC'
      : 'items.published_at DESC, items.id DESC';
  if (groupByFeed) {
    return `feeds.title COLLATE NOCASE ASC, ${pub}`;
  }
  return pub;
}

export async function listItems(
  db: SQLiteDatabase,
  options: ListItemsOptions = {}
): Promise<ItemListRow[]> {
  const limit = options.limit ?? 50;
  const sortOrder = options.sortOrder ?? 'newest';
  const groupByFeed = options.groupByFeed ?? false;
  const clauses: string[] = [];
  const params: (string | number | null)[] = [];

  if (options.feedId != null) {
    clauses.push('items.feed_id = ?');
    params.push(options.feedId);
  }
  if (options.unreadOnly) {
    clauses.push('items.is_read = 0');
  }
  if (options.starredOnly) {
    clauses.push('items.is_starred = 1');
  }
  if (options.tagId != null) {
    clauses.push(
      'EXISTS (SELECT 1 FROM item_tags WHERE item_tags.item_id = items.id AND item_tags.tag_id = ?)'
    );
    params.push(options.tagId);
  }
  const q = options.query?.trim();
  if (q) {
    const terms = parseSearchTerms(q);
    if (terms.length === 0) {
      clauses.push('0');
    } else {
      for (const term of terms) {
        const like = likePattern(term);
        clauses.push(SEARCH_TERM_SQL);
        params.push(like, like, like);
      }
    }
  }
  if (options.cursor) {
    if (sortOrder === 'oldest') {
      clauses.push(
        `(
          (items.published_at IS NULL AND ? IS NOT NULL)
          OR (items.published_at > ?)
          OR (items.published_at = ? AND items.id > ?)
          OR (items.published_at IS NULL AND ? IS NULL AND items.id > ?)
        )`
      );
    } else {
      clauses.push(
        `(
          (items.published_at IS NOT NULL AND ? IS NULL)
          OR (items.published_at < ?)
          OR (items.published_at = ? AND items.id < ?)
          OR (items.published_at IS NULL AND ? IS NULL AND items.id < ?)
        )`
      );
    }
    params.push(
      options.cursor.published_at,
      options.cursor.published_at,
      options.cursor.published_at,
      options.cursor.id,
      options.cursor.published_at,
      options.cursor.id
    );
  }

  const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
  params.push(limit);

  return db.getAllAsync<ItemListRow>(
    `${LIST_SELECT}
     ${where}
     ORDER BY ${orderClause(sortOrder, groupByFeed)}
     LIMIT ?`,
    ...params
  );
}

export async function getItem(db: SQLiteDatabase, id: number): Promise<ItemDetail | null> {
  return db.getFirstAsync<ItemDetail>(
    `SELECT
      items.id,
      items.feed_id,
      items.guid,
      items.title,
      items.url,
      items.author,
      items.summary,
      items.content,
      items.offline_html,
      items.image_url,
      (
        SELECT local_path FROM item_media
        WHERE item_media.item_id = items.id AND item_media.kind = 'thumb'
        LIMIT 1
      ) AS image_path,
      items.published_at,
      items.is_read,
      items.is_starred,
      ${TAG_NAMES_SELECT} AS tag_names,
      feeds.title AS feed_title,
      feeds.load_images AS feed_load_images,
      feeds.offline_format AS feed_offline_format,
      feeds.view_format AS feed_view_format,
      feeds.tts_language AS feed_tts_language
     FROM items
     INNER JOIN feeds ON feeds.id = items.feed_id
     WHERE items.id = ?`,
    id
  );
}

export async function updateItemOfflineHtml(
  db: SQLiteDatabase,
  itemId: number,
  offlineHtml: string | null
): Promise<void> {
  await db.runAsync(`UPDATE items SET offline_html = ? WHERE id = ?`, offlineHtml, itemId);
}

export async function countItemsInFeed(
  db: SQLiteDatabase,
  feedId: number
): Promise<number> {
  const row = await db.getFirstAsync<{ count: number }>(
    `SELECT COUNT(*) AS count FROM items WHERE feed_id = ?`,
    feedId
  );
  return row?.count ?? 0;
}

export async function itemPositionInFeed(
  db: SQLiteDatabase,
  item: { id: number; feed_id: number; published_at: number | null },
  sortOrder: SortOrder = 'newest'
): Promise<{ current: number; total: number }> {
  const total = await countItemsInFeed(db, item.feed_id);
  const ahead =
    sortOrder === 'oldest'
      ? await db.getFirstAsync<{ ahead: number }>(
          `SELECT COUNT(*) AS ahead FROM items
           WHERE feed_id = ?
             AND (
               published_at < ?
               OR (published_at = ? AND id < ?)
               OR (published_at IS NULL AND ? IS NOT NULL)
               OR (published_at IS NULL AND ? IS NULL AND id < ?)
             )`,
          item.feed_id,
          item.published_at,
          item.published_at,
          item.id,
          item.published_at,
          item.published_at,
          item.id
        )
      : await db.getFirstAsync<{ ahead: number }>(
          `SELECT COUNT(*) AS ahead FROM items
           WHERE feed_id = ?
             AND (
               published_at > ?
               OR (published_at = ? AND id > ?)
               OR (published_at IS NOT NULL AND ? IS NULL)
               OR (published_at IS NULL AND ? IS NULL AND id > ?)
             )`,
          item.feed_id,
          item.published_at,
          item.published_at,
          item.id,
          item.published_at,
          item.published_at,
          item.id
        );
  return { current: (ahead?.ahead ?? 0) + 1, total };
}

/**
 * higher = previous in reading order (toward start of list).
 * lower = next in reading order (toward end of list).
 * With newest-first: higher = newer, lower = older.
 * With oldest-first: higher = older, lower = newer.
 */
export async function adjacentItemIds(
  db: SQLiteDatabase,
  item: { id: number; feed_id: number; published_at: number | null },
  sortOrder: SortOrder = 'newest'
): Promise<{ higherId: number | null; lowerId: number | null }> {
  if (sortOrder === 'oldest') {
    const higher = await db.getFirstAsync<{ id: number }>(
      `SELECT id FROM items
       WHERE feed_id = ?
         AND (
           published_at < ?
           OR (published_at = ? AND id < ?)
           OR (published_at IS NULL AND ? IS NOT NULL)
           OR (published_at IS NULL AND ? IS NULL AND id < ?)
         )
       ORDER BY published_at DESC, id DESC
       LIMIT 1`,
      item.feed_id,
      item.published_at,
      item.published_at,
      item.id,
      item.published_at,
      item.published_at,
      item.id
    );

    const lower = await db.getFirstAsync<{ id: number }>(
      `SELECT id FROM items
       WHERE feed_id = ?
         AND (
           published_at > ?
           OR (published_at = ? AND id > ?)
           OR (published_at IS NOT NULL AND ? IS NULL)
         )
       ORDER BY published_at ASC, id ASC
       LIMIT 1`,
      item.feed_id,
      item.published_at,
      item.published_at,
      item.id,
      item.published_at
    );

    return { higherId: higher?.id ?? null, lowerId: lower?.id ?? null };
  }

  const higher = await db.getFirstAsync<{ id: number }>(
    `SELECT id FROM items
     WHERE feed_id = ?
       AND (
         published_at > ?
         OR (published_at = ? AND id > ?)
         OR (published_at IS NOT NULL AND ? IS NULL)
       )
     ORDER BY published_at ASC, id ASC
     LIMIT 1`,
    item.feed_id,
    item.published_at,
    item.published_at,
    item.id,
    item.published_at
  );

  const lower = await db.getFirstAsync<{ id: number }>(
    `SELECT id FROM items
     WHERE feed_id = ?
       AND (
         published_at < ?
         OR (published_at = ? AND id < ?)
         OR (published_at IS NULL AND ? IS NOT NULL)
         OR (published_at IS NULL AND ? IS NULL AND id < ?)
       )
     ORDER BY published_at DESC, id DESC
     LIMIT 1`,
    item.feed_id,
    item.published_at,
    item.published_at,
    item.id,
    item.published_at,
    item.published_at,
    item.id
  );

  return { higherId: higher?.id ?? null, lowerId: lower?.id ?? null };
}

export type ParsedItemInput = {
  guid: string;
  title: string;
  url?: string | null;
  author?: string | null;
  summary?: string | null;
  content?: string | null;
  image_url?: string | null;
  published_at?: number | null;
};

export async function upsertItems(
  db: SQLiteDatabase,
  feedId: number,
  items: ParsedItemInput[]
): Promise<number> {
  let inserted = 0;
  await db.withTransactionAsync(async () => {
    for (const item of items) {
      const existing = await db.getFirstAsync<{ id: number }>(
        `SELECT id FROM items WHERE feed_id = ? AND guid = ?`,
        feedId,
        item.guid
      );
      if (existing) {
        await db.runAsync(
          `UPDATE items SET
            title = ?,
            url = ?,
            author = ?,
            summary = ?,
            content = ?,
            image_url = ?,
            published_at = ?
           WHERE id = ?`,
          item.title,
          item.url ?? null,
          item.author ?? null,
          item.summary ?? null,
          item.content ?? null,
          item.image_url ?? null,
          item.published_at ?? null,
          existing.id
        );
      } else {
        const cleaned = await db.getFirstAsync<{ guid: string }>(
          `SELECT guid FROM cleaned_items WHERE feed_id = ? AND guid = ?`,
          feedId,
          item.guid
        );
        if (cleaned) continue;
        await db.runAsync(
          `INSERT INTO items (
            feed_id, guid, title, url, author, summary, content, image_url, published_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          feedId,
          item.guid,
          item.title,
          item.url ?? null,
          item.author ?? null,
          item.summary ?? null,
          item.content ?? null,
          item.image_url ?? null,
          item.published_at ?? null
        );
        inserted += 1;
      }
    }
    await recountUnread(db, feedId);
  });
  return inserted;
}

/** Keep newest `limit` items; delete older ones (and their media). */
export async function pruneFeedToLimit(
  db: SQLiteDatabase,
  feedId: number,
  limit: number
): Promise<void> {
  if (limit <= 0) return;
  const overflow = await db.getAllAsync<{ id: number }>(
    `SELECT id FROM items
     WHERE feed_id = ?
     ORDER BY published_at IS NULL ASC, published_at DESC, id DESC
     LIMIT -1 OFFSET ?`,
    feedId,
    limit
  );
  if (!overflow.length) return;
  const overflowIds = overflow.map((r) => r.id);
  const saved = await db.getAllAsync<{ id: number }>(
    `SELECT id FROM items
     WHERE id IN (${overflowIds.map(() => '?').join(',')})
       AND (
         is_starred = 1
         OR EXISTS (SELECT 1 FROM item_tags WHERE item_tags.item_id = items.id)
       )`,
    ...overflowIds
  );
  const savedIds = new Set(saved.map((r) => r.id));
  const ids = overflowIds.filter((id) => !savedIds.has(id));
  if (!ids.length) return;
  await purgeItemCaches(db, ids);
  await db.runAsync(
    `DELETE FROM items WHERE id IN (${ids.map(() => '?').join(',')})`,
    ...ids
  );
  await recountUnread(db, feedId);
}

export async function setItemRead(
  db: SQLiteDatabase,
  id: number,
  isRead: boolean
): Promise<void> {
  const item = await db.getFirstAsync<{ feed_id: number; is_read: number }>(
    `SELECT feed_id, is_read FROM items WHERE id = ?`,
    id
  );
  if (!item || Boolean(item.is_read) === isRead) return;
  await db.runAsync(
    `UPDATE items SET is_read = ?, read_at = ? WHERE id = ?`,
    isRead ? 1 : 0,
    isRead ? Date.now() : null,
    id
  );
  await recountUnread(db, item.feed_id);
}

export async function setItemStarred(
  db: SQLiteDatabase,
  id: number,
  isStarred: boolean
): Promise<void> {
  const item = await db.getFirstAsync<{ is_read: number; is_starred: number }>(
    `SELECT is_read, is_starred FROM items WHERE id = ?`,
    id
  );
  if (!item) return;
  await db.runAsync(
    `UPDATE items SET is_starred = ? WHERE id = ?`,
    isStarred ? 1 : 0,
    id
  );
  if (isStarred) {
    const { saveArticleForOffline } = await import('@/services/itemCache');
    await saveArticleForOffline(db, id);
    return;
  }
  if (item.is_read && !(await itemHasTags(db, id))) {
    await purgeItemCache(db, id);
  }
}

export async function markAllRead(
  db: SQLiteDatabase,
  feedId?: number | null
): Promise<void> {
  const toPurge = await db.getAllAsync<{ id: number }>(
    feedId != null
      ? `SELECT id FROM items WHERE feed_id = ? AND is_read = 0 AND is_starred = 0
         AND NOT EXISTS (SELECT 1 FROM item_tags WHERE item_tags.item_id = items.id)`
      : `SELECT id FROM items WHERE is_read = 0 AND is_starred = 0
         AND NOT EXISTS (SELECT 1 FROM item_tags WHERE item_tags.item_id = items.id)`,
    ...(feedId != null ? [feedId] : [])
  );

  const readAt = Date.now();
  await db.withTransactionAsync(async () => {
    if (feedId != null) {
      await db.runAsync(
        `UPDATE items SET is_read = 1, read_at = ? WHERE feed_id = ? AND is_read = 0`,
        readAt,
        feedId
      );
      await recountUnread(db, feedId);
    } else {
      await db.runAsync(
        `UPDATE items SET is_read = 1, read_at = ? WHERE is_read = 0`,
        readAt
      );
      await db.runAsync(`UPDATE feeds SET unread_count = 0`);
    }
  });

  await purgeItemCaches(
    db,
    toPurge.map((row) => row.id)
  );
}

export async function markAllUnread(
  db: SQLiteDatabase,
  feedId: number
): Promise<void> {
  await db.withTransactionAsync(async () => {
    await db.runAsync(
      `UPDATE items SET is_read = 0, read_at = NULL WHERE feed_id = ? AND is_read = 1`,
      feedId
    );
    await recountUnread(db, feedId);
  });
}

export async function countReadInFeed(
  db: SQLiteDatabase,
  feedId: number
): Promise<number> {
  const row = await db.getFirstAsync<{ c: number }>(
    `SELECT COUNT(*) AS c FROM items WHERE feed_id = ? AND is_read = 1`,
    feedId
  );
  return row?.c ?? 0;
}

export async function countStarredItems(db: SQLiteDatabase): Promise<number> {
  const row = await db.getFirstAsync<{ c: number }>(
    `SELECT COUNT(*) AS c FROM items WHERE is_starred = 1`
  );
  return row?.c ?? 0;
}

export async function countReadInTag(
  db: SQLiteDatabase,
  tagId: number
): Promise<number> {
  const row = await db.getFirstAsync<{ c: number }>(
    `SELECT COUNT(*) AS c
     FROM items
     INNER JOIN item_tags ON item_tags.item_id = items.id
     WHERE item_tags.tag_id = ? AND items.is_read = 1`,
    tagId
  );
  return row?.c ?? 0;
}

export async function countUnreadInTag(
  db: SQLiteDatabase,
  tagId: number
): Promise<number> {
  const row = await db.getFirstAsync<{ c: number }>(
    `SELECT COUNT(*) AS c
     FROM items
     INNER JOIN item_tags ON item_tags.item_id = items.id
     WHERE item_tags.tag_id = ? AND items.is_read = 0`,
    tagId
  );
  return row?.c ?? 0;
}

export async function countReadStarred(db: SQLiteDatabase): Promise<number> {
  const row = await db.getFirstAsync<{ c: number }>(
    `SELECT COUNT(*) AS c FROM items WHERE is_starred = 1 AND is_read = 1`
  );
  return row?.c ?? 0;
}

export async function countUnreadStarred(db: SQLiteDatabase): Promise<number> {
  const row = await db.getFirstAsync<{ c: number }>(
    `SELECT COUNT(*) AS c FROM items WHERE is_starred = 1 AND is_read = 0`
  );
  return row?.c ?? 0;
}

async function recountFeeds(
  db: SQLiteDatabase,
  feedIds: number[]
): Promise<void> {
  const unique = [...new Set(feedIds)];
  for (const feedId of unique) {
    await recountUnread(db, feedId);
  }
}

export async function markTagRead(
  db: SQLiteDatabase,
  tagId: number
): Promise<void> {
  const feeds = await db.getAllAsync<{ feed_id: number }>(
    `SELECT DISTINCT items.feed_id AS feed_id
     FROM items
     INNER JOIN item_tags ON item_tags.item_id = items.id
     WHERE item_tags.tag_id = ? AND items.is_read = 0`,
    tagId
  );

  await db.withTransactionAsync(async () => {
    await db.runAsync(
      `UPDATE items SET is_read = 1, read_at = ?
       WHERE is_read = 0
         AND id IN (SELECT item_id FROM item_tags WHERE tag_id = ?)`,
      Date.now(),
      tagId
    );
    await recountFeeds(
      db,
      feeds.map((row) => row.feed_id)
    );
  });
}

export async function markTagUnread(
  db: SQLiteDatabase,
  tagId: number
): Promise<void> {
  const feeds = await db.getAllAsync<{ feed_id: number }>(
    `SELECT DISTINCT items.feed_id AS feed_id
     FROM items
     INNER JOIN item_tags ON item_tags.item_id = items.id
     WHERE item_tags.tag_id = ? AND items.is_read = 1`,
    tagId
  );

  await db.withTransactionAsync(async () => {
    await db.runAsync(
      `UPDATE items SET is_read = 0, read_at = NULL
       WHERE is_read = 1
         AND id IN (SELECT item_id FROM item_tags WHERE tag_id = ?)`,
      tagId
    );
    await recountFeeds(
      db,
      feeds.map((row) => row.feed_id)
    );
  });
}

export async function markStarredRead(db: SQLiteDatabase): Promise<void> {
  const feeds = await db.getAllAsync<{ feed_id: number }>(
    `SELECT DISTINCT feed_id FROM items WHERE is_starred = 1 AND is_read = 0`
  );

  await db.withTransactionAsync(async () => {
    await db.runAsync(
      `UPDATE items SET is_read = 1, read_at = ? WHERE is_starred = 1 AND is_read = 0`,
      Date.now()
    );
    await recountFeeds(
      db,
      feeds.map((row) => row.feed_id)
    );
  });
}

export async function markStarredUnread(db: SQLiteDatabase): Promise<void> {
  const feeds = await db.getAllAsync<{ feed_id: number }>(
    `SELECT DISTINCT feed_id FROM items WHERE is_starred = 1 AND is_read = 1`
  );

  await db.withTransactionAsync(async () => {
    await db.runAsync(
      `UPDATE items SET is_read = 0, read_at = NULL WHERE is_starred = 1 AND is_read = 1`
    );
    await recountFeeds(
      db,
      feeds.map((row) => row.feed_id)
    );
  });
}
