import { Directory, File, Paths } from 'expo-file-system';
import type { SQLiteDatabase } from 'expo-sqlite';

export type MediaKind = 'thumb' | 'inline';

export type ItemMediaRow = {
  id: number;
  item_id: number;
  source_url: string;
  local_path: string;
  kind: MediaKind;
};

export async function listItemMedia(
  db: SQLiteDatabase,
  itemId: number
): Promise<ItemMediaRow[]> {
  return db.getAllAsync<ItemMediaRow>(
    `SELECT * FROM item_media WHERE item_id = ?`,
    itemId
  );
}

export async function getThumbPath(
  db: SQLiteDatabase,
  itemId: number
): Promise<string | null> {
  const row = await db.getFirstAsync<{ local_path: string }>(
    `SELECT local_path FROM item_media WHERE item_id = ? AND kind = 'thumb' LIMIT 1`,
    itemId
  );
  return row?.local_path ?? null;
}

export async function upsertItemMedia(
  db: SQLiteDatabase,
  itemId: number,
  sourceUrl: string,
  localPath: string,
  kind: MediaKind
): Promise<void> {
  await db.runAsync(
    `INSERT INTO item_media (item_id, source_url, local_path, kind)
     VALUES (?, ?, ?, ?)
     ON CONFLICT(item_id, source_url) DO UPDATE SET
       local_path = excluded.local_path,
       kind = excluded.kind`,
    itemId,
    sourceUrl,
    localPath,
    kind
  );
}

export async function mediaMapForItem(
  db: SQLiteDatabase,
  itemId: number
): Promise<Map<string, string>> {
  const rows = await listItemMedia(db, itemId);
  return new Map(rows.map((row) => [row.source_url, row.local_path]));
}

function deleteMediaDir(itemId: number): void {
  try {
    const dir = new Directory(Paths.document, 'item-media', String(itemId));
    if (dir.exists) {
      dir.delete();
    }
  } catch {
    // ignore missing files
  }
}

export async function clearItemContentIfAllowed(
  db: SQLiteDatabase,
  itemId: number
): Promise<void> {
  await db.runAsync(
    `UPDATE items SET content = NULL, offline_html = NULL
     WHERE id = ? AND is_read = 1 AND is_starred = 0
       AND NOT EXISTS (SELECT 1 FROM item_tags WHERE item_tags.item_id = items.id)`,
    itemId
  );
}

export async function purgeItemCache(
  db: SQLiteDatabase,
  itemId: number
): Promise<void> {
  const rows = await listItemMedia(db, itemId);
  for (const row of rows) {
    try {
      const file = new File(row.local_path);
      if (file.exists) file.delete();
    } catch {
      // ignore
    }
  }
  await db.runAsync(`DELETE FROM item_media WHERE item_id = ?`, itemId);
  deleteMediaDir(itemId);
  await clearItemContentIfAllowed(db, itemId);
}

export async function purgeItemCaches(
  db: SQLiteDatabase,
  itemIds: number[]
): Promise<void> {
  for (const id of itemIds) {
    await purgeItemCache(db, id);
  }
}

export async function listUnreadItemIdsNeedingCache(
  db: SQLiteDatabase,
  feedId?: number | null
): Promise<number[]> {
  const params: number[] = [];
  let sql = `
    SELECT items.id FROM items
    INNER JOIN feeds ON feeds.id = items.feed_id
    WHERE items.is_read = 0
      AND (
        (
          feeds.offline_format IN ('full_page', 'full_page_no_images')
          AND items.url IS NOT NULL
          AND IFNULL(items.offline_html, '') = ''
        )
        OR (
          feeds.load_images = 1
          AND feeds.offline_format != 'full_page_no_images'
          AND items.id NOT IN (SELECT DISTINCT item_id FROM item_media)
        )
      )
  `;
  if (feedId != null) {
    sql += ` AND items.feed_id = ?`;
    params.push(feedId);
  }
  sql += ` ORDER BY items.published_at DESC, items.id DESC LIMIT 100`;
  const rows = await db.getAllAsync<{ id: number }>(sql, ...params);
  return rows.map((row) => row.id);
}
