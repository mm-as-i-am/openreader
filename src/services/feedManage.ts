import type { SQLiteDatabase } from 'expo-sqlite';
import { deleteFeed, getFeed, renameFeed as renameFeedRow } from '@/db/feeds';
import { purgeItemCaches } from '@/db/media';
import { deleteFeedIconFile } from '@/services/icons';

export async function renameFeed(
  db: SQLiteDatabase,
  id: number,
  title: string
): Promise<void> {
  await renameFeedRow(db, id, title);
}

export async function removeFeed(db: SQLiteDatabase, id: number): Promise<void> {
  const feed = await getFeed(db, id);
  if (!feed) return;

  const items = await db.getAllAsync<{ id: number }>(
    `SELECT id FROM items WHERE feed_id = ?`,
    id
  );
  await purgeItemCaches(
    db,
    items.map((row) => row.id)
  );
  await deleteFeedIconFile(feed.icon_path);
  await deleteFeed(db, id);
}
