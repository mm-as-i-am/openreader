import type { SQLiteDatabase } from 'expo-sqlite';
import type { Feed, FeedSortMode, FeedViewFormat, OfflineFormat } from './types';

function isoSpeechLang(code: string | null | undefined): string | null {
  const raw = (code ?? '').trim().toLowerCase();
  if (!raw) return null;
  return raw.split(/[-_]/)[0] || null;
}

export type { FeedSortMode, FeedViewFormat, OfflineFormat };

function orderByFeedSort(mode: FeedSortMode): string {
  switch (mode) {
    case 'dateNewest':
      return `last_fetched_at IS NULL, last_fetched_at DESC, title COLLATE NOCASE ASC`;
    case 'dateOldest':
      return `last_fetched_at IS NULL, last_fetched_at ASC, title COLLATE NOCASE ASC`;
    case 'za':
      return `title COLLATE NOCASE DESC`;
    case 'custom':
      return `position ASC, title COLLATE NOCASE ASC`;
    case 'az':
    default:
      return `title COLLATE NOCASE ASC`;
  }
}

export async function listFeeds(
  db: SQLiteDatabase,
  sortMode: FeedSortMode = 'az'
): Promise<Feed[]> {
  return db.getAllAsync<Feed>(
    `SELECT * FROM feeds ORDER BY ${orderByFeedSort(sortMode)}`
  );
}

export async function getFeed(db: SQLiteDatabase, id: number): Promise<Feed | null> {
  return db.getFirstAsync<Feed>(`SELECT * FROM feeds WHERE id = ?`, id);
}

export async function getFeedByUrl(
  db: SQLiteDatabase,
  feedUrl: string
): Promise<Feed | null> {
  return db.getFirstAsync<Feed>(`SELECT * FROM feeds WHERE feed_url = ?`, feedUrl);
}

export async function totalUnread(db: SQLiteDatabase): Promise<number> {
  const row = await db.getFirstAsync<{ total: number }>(
    `SELECT COALESCE(SUM(unread_count), 0) AS total FROM feeds`
  );
  return row?.total ?? 0;
}

export async function insertFeed(
  db: SQLiteDatabase,
  input: {
    title: string;
    feed_url: string;
    site_url?: string | null;
    description?: string | null;
    icon_source_url?: string | null;
  }
): Promise<number> {
  const now = Date.now();
  const maxRow = await db.getFirstAsync<{ m: number | null }>(
    `SELECT MAX(position) AS m FROM feeds`
  );
  const position = (maxRow?.m ?? -1) + 1;
  const result = await db.runAsync(
    `INSERT INTO feeds (
      title, feed_url, site_url, description, icon_source_url, created_at, position
    ) VALUES (?, ?, ?, ?, ?, ?, ?)`,
    input.title,
    input.feed_url,
    input.site_url ?? null,
    input.description ?? null,
    input.icon_source_url ?? null,
    now,
    position
  );
  return result.lastInsertRowId;
}

export async function updateFeedMeta(
  db: SQLiteDatabase,
  id: number,
  input: {
    title?: string;
    site_url?: string | null;
    description?: string | null;
    etag?: string | null;
    last_modified?: string | null;
    last_fetched_at?: number | null;
  }
): Promise<void> {
  const feed = await getFeed(db, id);
  if (!feed) return;
  await db.runAsync(
    `UPDATE feeds SET
      title = ?,
      site_url = ?,
      description = ?,
      etag = ?,
      last_modified = ?,
      last_fetched_at = ?
     WHERE id = ?`,
    input.title ?? feed.title,
    input.site_url !== undefined ? input.site_url : feed.site_url,
    input.description !== undefined ? input.description : feed.description,
    input.etag !== undefined ? input.etag : feed.etag,
    input.last_modified !== undefined ? input.last_modified : feed.last_modified,
    input.last_fetched_at !== undefined ? input.last_fetched_at : feed.last_fetched_at,
    id
  );
}

export async function updateFeedIcon(
  db: SQLiteDatabase,
  id: number,
  iconSourceUrl: string | null,
  iconPath: string | null
): Promise<void> {
  await db.runAsync(
    `UPDATE feeds SET icon_source_url = ?, icon_path = ? WHERE id = ?`,
    iconSourceUrl,
    iconPath,
    id
  );
}

export async function recountUnread(db: SQLiteDatabase, feedId: number): Promise<void> {
  await db.runAsync(
    `UPDATE feeds SET unread_count = (
       SELECT COUNT(*) FROM items WHERE feed_id = ? AND is_read = 0
     ) WHERE id = ?`,
    feedId,
    feedId
  );
}

export async function feedsNeedingRefresh(
  db: SQLiteDatabase,
  olderThanMs: number
): Promise<Feed[]> {
  const cutoff = Date.now() - olderThanMs;
  return db.getAllAsync<Feed>(
    `SELECT * FROM feeds
     WHERE exclude_from_sync = 0
       AND (last_fetched_at IS NULL OR last_fetched_at < ?)
     ORDER BY title COLLATE NOCASE ASC`,
    cutoff
  );
}

export async function renameFeed(
  db: SQLiteDatabase,
  id: number,
  title: string
): Promise<void> {
  const trimmed = title.trim();
  if (!trimmed) return;
  await db.runAsync(`UPDATE feeds SET title = ? WHERE id = ?`, trimmed, id);
}

export async function setFeedLoadImages(
  db: SQLiteDatabase,
  id: number,
  loadImages: boolean
): Promise<void> {
  await db.runAsync(
    `UPDATE feeds SET load_images = ? WHERE id = ?`,
    loadImages ? 1 : 0,
    id
  );
}

export async function updateFeedSettings(
  db: SQLiteDatabase,
  id: number,
  input: {
    title: string;
    exclude_from_sync: boolean;
    load_images: boolean;
    user_agent: string;
    offline_format: OfflineFormat;
    view_format: FeedViewFormat;
    tts_language: string | null;
  }
): Promise<void> {
  const trimmed = input.title.trim();
  if (!trimmed) return;
  const feed = await getFeed(db, id);
  const formatChanged = feed != null && feed.offline_format !== input.offline_format;
  await db.runAsync(
    `UPDATE feeds SET
      title = ?,
      exclude_from_sync = ?,
      load_images = ?,
      user_agent = ?,
      offline_format = ?,
      view_format = ?,
      tts_language = ?
     WHERE id = ?`,
    trimmed,
    input.exclude_from_sync ? 1 : 0,
    input.load_images ? 1 : 0,
    input.user_agent || 'standard',
    input.offline_format || 'default',
    input.view_format || 'default',
    isoSpeechLang(input.tts_language),
    id
  );
  if (formatChanged) {
    await db.runAsync(`UPDATE items SET offline_html = NULL WHERE feed_id = ?`, id);
  }
}

export async function setFeedTtsLanguage(
  db: SQLiteDatabase,
  id: number,
  language: string
): Promise<void> {
  const trimmed = isoSpeechLang(language);
  if (!trimmed) return;
  await db.runAsync(`UPDATE feeds SET tts_language = ? WHERE id = ?`, trimmed, id);
}

export async function deleteFeed(db: SQLiteDatabase, id: number): Promise<void> {
  await db.runAsync(`DELETE FROM feeds WHERE id = ?`, id);
}

export async function reorderFeeds(
  db: SQLiteDatabase,
  orderedIds: number[]
): Promise<void> {
  await db.withTransactionAsync(async () => {
    for (let i = 0; i < orderedIds.length; i++) {
      await db.runAsync(`UPDATE feeds SET position = ? WHERE id = ?`, i, orderedIds[i]);
    }
  });
}
