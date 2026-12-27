import type { SQLiteDatabase } from 'expo-sqlite';
import type { CleanupAge } from '@/context/PrefsContext';
import { purgeItemCache, purgeItemCaches } from '@/db/media';
import { recountUnread } from '@/db/feeds';

function ageMs(age: CleanupAge): number | null {
  switch (age) {
    case 'immediate':
      return 0;
    case '1d':
      return 1 * 24 * 60 * 60 * 1000;
    case '2d':
      return 2 * 24 * 60 * 60 * 1000;
    case '3d':
      return 3 * 24 * 60 * 60 * 1000;
    case '5d':
      return 5 * 24 * 60 * 60 * 1000;
    case '1w':
      return 7 * 24 * 60 * 60 * 1000;
    case '2w':
      return 14 * 24 * 60 * 60 * 1000;
    case '4w':
      return 28 * 24 * 60 * 60 * 1000;
    case 'never':
    default:
      return null;
  }
}

async function deleteMatching(
  db: SQLiteDatabase,
  whereSql: string,
  params: (string | number)[]
): Promise<void> {
  const rows = await db.getAllAsync<{ id: number; feed_id: number; guid: string }>(
    `SELECT id, feed_id, guid FROM items WHERE ${whereSql}`,
    ...params
  );
  if (!rows.length) return;
  const ids = rows.map((r) => r.id);
  await purgeItemCaches(db, ids);
  for (const row of rows) {
    await db.runAsync(
      `INSERT OR IGNORE INTO cleaned_items (feed_id, guid) VALUES (?, ?)`,
      row.feed_id,
      row.guid
    );
  }
  await db.runAsync(
    `DELETE FROM items WHERE id IN (${ids.map(() => '?').join(',')})`,
    ...ids
  );
  const feedIds = [...new Set(rows.map((r) => r.feed_id))];
  for (const feedId of feedIds) {
    await recountUnread(db, feedId);
  }
}

export async function runArticleCleanup(
  db: SQLiteDatabase,
  options: {
    cleanupReadAge: CleanupAge;
    cleanupUnreadAge: CleanupAge;
    keepStarredOnCleanup: boolean;
  }
): Promise<void> {
  const starredClause = options.keepStarredOnCleanup
    ? `AND is_starred = 0 AND NOT EXISTS (SELECT 1 FROM item_tags WHERE item_tags.item_id = items.id)`
    : '';
  const now = Date.now();

  const readMs = ageMs(options.cleanupReadAge);
  if (readMs != null) {
    const cutoff = now - readMs;
    await deleteMatching(
      db,
      `is_read = 1 ${starredClause} AND COALESCE(read_at, 0) < ?`,
      [cutoff]
    );
  }

  const unreadMs = ageMs(options.cleanupUnreadAge);
  if (unreadMs != null) {
    const cutoff = now - unreadMs;
    await deleteMatching(
      db,
      `is_read = 0 ${starredClause} AND COALESCE(published_at, 0) < ?`,
      [cutoff]
    );
  }
}

export type CleanupNowProgress = {
  current: number;
  total: number;
};

export async function runCleanupNow(
  db: SQLiteDatabase,
  options: {
    includeStarredAndTagged: boolean;
    onProgress?: (progress: CleanupNowProgress) => void;
  }
): Promise<number> {
  const rows = await db.getAllAsync<{ id: number; feed_id: number }>(
    options.includeStarredAndTagged
      ? `SELECT id, feed_id FROM items ORDER BY id ASC`
      : `SELECT id, feed_id FROM items
         WHERE is_starred = 0
           AND NOT EXISTS (
             SELECT 1 FROM item_tags WHERE item_tags.item_id = items.id
           )
         ORDER BY id ASC`
  );
  const total = rows.length;
  options.onProgress?.({ current: 0, total });
  const feedIds = new Set<number>();
  for (let i = 0; i < rows.length; i++) {
    const row = rows[i];
    await purgeItemCache(db, row.id);
    await db.runAsync(`DELETE FROM items WHERE id = ?`, row.id);
    feedIds.add(row.feed_id);
    options.onProgress?.({ current: i + 1, total });
    await new Promise<void>((resolve) => setTimeout(resolve, 0));
  }
  for (const feedId of feedIds) {
    await recountUnread(db, feedId);
  }
  return total;
}
