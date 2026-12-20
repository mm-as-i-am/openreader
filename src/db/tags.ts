import type { SQLiteDatabase } from 'expo-sqlite';
import { pruneAutomationsWithoutTags } from './automations';
import { purgeItemCache } from './media';

export type Tag = {
  id: number;
  name: string;
};

export type TagWithCount = Tag & {
  article_count: number;
};

const TAG_NAMES_SELECT = `
  (
    SELECT GROUP_CONCAT(name, ', ') FROM (
      SELECT tags.name AS name
      FROM item_tags
      INNER JOIN tags ON tags.id = item_tags.tag_id
      WHERE item_tags.item_id = items.id
      ORDER BY tags.name COLLATE NOCASE ASC
    )
  )
`;

export { TAG_NAMES_SELECT };

export async function listTags(db: SQLiteDatabase): Promise<Tag[]> {
  return db.getAllAsync<Tag>(
    `SELECT id, name FROM tags ORDER BY name COLLATE NOCASE ASC`
  );
}

export async function listTagsWithCounts(db: SQLiteDatabase): Promise<TagWithCount[]> {
  return db.getAllAsync<TagWithCount>(
    `SELECT tags.id, tags.name, COUNT(item_tags.item_id) AS article_count
     FROM tags
     LEFT JOIN item_tags ON item_tags.tag_id = tags.id
     GROUP BY tags.id
     ORDER BY tags.name COLLATE NOCASE ASC`
  );
}

export type AssignedTag = Tag & {
  article_count: number;
  unread_count: number;
};

export async function listAssignedTags(db: SQLiteDatabase): Promise<AssignedTag[]> {
  return db.getAllAsync<AssignedTag>(
    `SELECT tags.id, tags.name,
            COUNT(items.id) AS article_count,
            SUM(CASE WHEN items.is_read = 0 THEN 1 ELSE 0 END) AS unread_count
     FROM tags
     INNER JOIN item_tags ON item_tags.tag_id = tags.id
     INNER JOIN items ON items.id = item_tags.item_id
     GROUP BY tags.id
     ORDER BY tags.name COLLATE NOCASE ASC`
  );
}

export async function getTag(db: SQLiteDatabase, id: number): Promise<Tag | null> {
  return db.getFirstAsync<Tag>(`SELECT id, name FROM tags WHERE id = ?`, id);
}

export async function findTagByName(
  db: SQLiteDatabase,
  name: string
): Promise<Tag | null> {
  const trimmed = name.trim();
  if (!trimmed) return null;
  return db.getFirstAsync<Tag>(
    `SELECT id, name FROM tags WHERE name = ? COLLATE NOCASE`,
    trimmed
  );
}

export async function createTag(db: SQLiteDatabase, name: string): Promise<Tag | null> {
  const trimmed = name.trim();
  if (!trimmed) return null;
  const existing = await findTagByName(db, trimmed);
  if (existing) return existing;
  const result = await db.runAsync(`INSERT INTO tags (name) VALUES (?)`, trimmed);
  return { id: result.lastInsertRowId, name: trimmed };
}

export async function renameTag(
  db: SQLiteDatabase,
  id: number,
  name: string
): Promise<'ok' | 'empty' | 'duplicate'> {
  const trimmed = name.trim();
  if (!trimmed) return 'empty';
  const existing = await findTagByName(db, trimmed);
  if (existing && existing.id !== id) return 'duplicate';
  await db.runAsync(`UPDATE tags SET name = ? WHERE id = ?`, trimmed, id);
  return 'ok';
}

export async function itemHasTags(db: SQLiteDatabase, itemId: number): Promise<boolean> {
  const row = await db.getFirstAsync<{ c: number }>(
    `SELECT COUNT(*) AS c FROM item_tags WHERE item_id = ?`,
    itemId
  );
  return (row?.c ?? 0) > 0;
}

export async function listTagIdsForItem(
  db: SQLiteDatabase,
  itemId: number
): Promise<number[]> {
  const rows = await db.getAllAsync<{ tag_id: number }>(
    `SELECT tag_id FROM item_tags WHERE item_id = ?`,
    itemId
  );
  return rows.map((row) => row.tag_id);
}

export async function listItemIdsForTag(
  db: SQLiteDatabase,
  tagId: number
): Promise<number[]> {
  const rows = await db.getAllAsync<{ item_id: number }>(
    `SELECT item_id FROM item_tags WHERE tag_id = ?`,
    tagId
  );
  return rows.map((row) => row.item_id);
}

export async function itemTagNames(
  db: SQLiteDatabase,
  itemId: number
): Promise<string | null> {
  const row = await db.getFirstAsync<{ tag_names: string | null }>(
    `SELECT ${TAG_NAMES_SELECT} AS tag_names FROM items WHERE items.id = ?`,
    itemId
  );
  return row?.tag_names ?? null;
}

async function itemIsStarred(db: SQLiteDatabase, itemId: number): Promise<boolean> {
  const row = await db.getFirstAsync<{ is_starred: number }>(
    `SELECT is_starred FROM items WHERE id = ?`,
    itemId
  );
  return Boolean(row?.is_starred);
}

async function itemIsRead(db: SQLiteDatabase, itemId: number): Promise<boolean> {
  const row = await db.getFirstAsync<{ is_read: number }>(
    `SELECT is_read FROM items WHERE id = ?`,
    itemId
  );
  return Boolean(row?.is_read);
}

export async function purgeItemIfUnsaved(
  db: SQLiteDatabase,
  itemId: number
): Promise<void> {
  if (!(await itemIsRead(db, itemId))) return;
  if (await itemIsStarred(db, itemId)) return;
  if (await itemHasTags(db, itemId)) return;
  await purgeItemCache(db, itemId);
}

export async function setItemTags(
  db: SQLiteDatabase,
  itemId: number,
  tagIds: number[]
): Promise<void> {
  const unique = [...new Set(tagIds)];
  await db.withTransactionAsync(async () => {
    await db.runAsync(`DELETE FROM item_tags WHERE item_id = ?`, itemId);
    for (const tagId of unique) {
      await db.runAsync(
        `INSERT OR IGNORE INTO item_tags (item_id, tag_id) VALUES (?, ?)`,
        itemId,
        tagId
      );
    }
  });
  if (unique.length === 0) {
    await purgeItemIfUnsaved(db, itemId);
  }
}

export async function addItemTags(
  db: SQLiteDatabase,
  itemId: number,
  tagIds: number[]
): Promise<number> {
  const unique = [...new Set(tagIds)];
  let added = 0;
  for (const tagId of unique) {
    const result = await db.runAsync(
      `INSERT OR IGNORE INTO item_tags (item_id, tag_id) VALUES (?, ?)`,
      itemId,
      tagId
    );
    added += result.changes;
  }
  return added;
}

export async function deleteTag(db: SQLiteDatabase, id: number): Promise<void> {
  const itemIds = await listItemIdsForTag(db, id);
  await db.runAsync(`DELETE FROM automation_tags WHERE tag_id = ?`, id);
  await db.runAsync(`DELETE FROM tags WHERE id = ?`, id);
  await pruneAutomationsWithoutTags(db);
  for (const itemId of itemIds) {
    await purgeItemIfUnsaved(db, itemId);
  }
}

export async function deleteTags(db: SQLiteDatabase, ids: number[]): Promise<void> {
  const unique = [...new Set(ids)].filter((id) => Number.isFinite(id));
  for (const id of unique) {
    await deleteTag(db, id);
  }
}
