import type { SQLiteDatabase } from 'expo-sqlite';

export async function migrate(db: SQLiteDatabase): Promise<void> {
  await db.execAsync(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;

    CREATE TABLE IF NOT EXISTS feeds (
      id INTEGER PRIMARY KEY AUTOINCREMENT NOT NULL,
      title TEXT NOT NULL,
      feed_url TEXT NOT NULL UNIQUE,
      site_url TEXT,
      description TEXT,
      icon_source_url TEXT,
      icon_path TEXT,
      unread_count INTEGER NOT NULL DEFAULT 0,
      etag TEXT,
      last_modified TEXT,
      last_fetched_at INTEGER,
      created_at INTEGER NOT NULL,
      position INTEGER NOT NULL DEFAULT 0,
      exclude_from_sync INTEGER NOT NULL DEFAULT 0,
      load_images INTEGER NOT NULL DEFAULT 1,
      user_agent TEXT NOT NULL DEFAULT 'standard',
      offline_format TEXT NOT NULL DEFAULT 'default',
      view_format TEXT NOT NULL DEFAULT 'default',
      tts_language TEXT
    );

    CREATE TABLE IF NOT EXISTS items (
      id INTEGER PRIMARY KEY AUTOINCREMENT NOT NULL,
      feed_id INTEGER NOT NULL,
      guid TEXT NOT NULL,
      title TEXT NOT NULL,
      url TEXT,
      author TEXT,
      summary TEXT,
      content TEXT,
      offline_html TEXT,
      image_url TEXT,
      published_at INTEGER,
      is_read INTEGER NOT NULL DEFAULT 0,
      is_starred INTEGER NOT NULL DEFAULT 0,
      read_at INTEGER,
      UNIQUE (feed_id, guid),
      FOREIGN KEY (feed_id) REFERENCES feeds(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_items_feed_published
      ON items (feed_id, published_at DESC, id DESC);
    CREATE INDEX IF NOT EXISTS idx_items_read_published
      ON items (is_read, published_at DESC, id DESC);
    CREATE INDEX IF NOT EXISTS idx_items_published
      ON items (published_at DESC, id DESC);
    CREATE INDEX IF NOT EXISTS idx_items_starred_published
      ON items (is_starred, published_at DESC, id DESC);

    CREATE TABLE IF NOT EXISTS item_media (
      id INTEGER PRIMARY KEY AUTOINCREMENT NOT NULL,
      item_id INTEGER NOT NULL,
      source_url TEXT NOT NULL,
      local_path TEXT NOT NULL,
      kind TEXT NOT NULL CHECK (kind IN ('thumb', 'inline')),
      UNIQUE (item_id, source_url),
      FOREIGN KEY (item_id) REFERENCES items(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_item_media_item
      ON item_media (item_id);

    CREATE TABLE IF NOT EXISTS tags (
      id INTEGER PRIMARY KEY AUTOINCREMENT NOT NULL,
      name TEXT NOT NULL COLLATE NOCASE UNIQUE
    );

    CREATE TABLE IF NOT EXISTS item_tags (
      item_id INTEGER NOT NULL,
      tag_id INTEGER NOT NULL,
      PRIMARY KEY (item_id, tag_id),
      FOREIGN KEY (item_id) REFERENCES items(id) ON DELETE CASCADE,
      FOREIGN KEY (tag_id) REFERENCES tags(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_item_tags_tag
      ON item_tags (tag_id);

    CREATE TABLE IF NOT EXISTS automations (
      id INTEGER PRIMARY KEY AUTOINCREMENT NOT NULL,
      query TEXT NOT NULL,
      notify INTEGER NOT NULL DEFAULT 0,
      enabled INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS automation_tags (
      automation_id INTEGER NOT NULL,
      tag_id INTEGER NOT NULL,
      PRIMARY KEY (automation_id, tag_id),
      FOREIGN KEY (automation_id) REFERENCES automations(id) ON DELETE CASCADE,
      FOREIGN KEY (tag_id) REFERENCES tags(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_automation_tags_tag
      ON automation_tags (tag_id);

    CREATE TABLE IF NOT EXISTS cleaned_items (
      feed_id INTEGER NOT NULL,
      guid TEXT NOT NULL,
      PRIMARY KEY (feed_id, guid),
      FOREIGN KEY (feed_id) REFERENCES feeds(id) ON DELETE CASCADE
    );
  `);

  const cols = await db.getAllAsync<{ name: string }>(`PRAGMA table_info(feeds)`);
  const colNames = new Set(cols.map((c) => c.name));

  if (!colNames.has('position')) {
    await db.execAsync(
      `ALTER TABLE feeds ADD COLUMN position INTEGER NOT NULL DEFAULT 0`
    );
    const rows = await db.getAllAsync<{ id: number }>(
      `SELECT id FROM feeds ORDER BY title COLLATE NOCASE ASC`
    );
    for (let i = 0; i < rows.length; i++) {
      await db.runAsync(`UPDATE feeds SET position = ? WHERE id = ?`, i, rows[i].id);
    }
  }

  if (!colNames.has('exclude_from_sync')) {
    await db.execAsync(
      `ALTER TABLE feeds ADD COLUMN exclude_from_sync INTEGER NOT NULL DEFAULT 0`
    );
  }
  if (!colNames.has('load_images')) {
    await db.execAsync(
      `ALTER TABLE feeds ADD COLUMN load_images INTEGER NOT NULL DEFAULT 1`
    );
  }
  if (!colNames.has('user_agent')) {
    await db.execAsync(
      `ALTER TABLE feeds ADD COLUMN user_agent TEXT NOT NULL DEFAULT 'standard'`
    );
  }
  if (!colNames.has('offline_format')) {
    await db.execAsync(
      `ALTER TABLE feeds ADD COLUMN offline_format TEXT NOT NULL DEFAULT 'default'`
    );
  }
  if (!colNames.has('view_format')) {
    await db.execAsync(
      `ALTER TABLE feeds ADD COLUMN view_format TEXT NOT NULL DEFAULT 'default'`
    );
  }
  if (!colNames.has('tts_language')) {
    await db.execAsync(`ALTER TABLE feeds ADD COLUMN tts_language TEXT`);
  }

  const itemCols = await db.getAllAsync<{ name: string }>(`PRAGMA table_info(items)`);
  const itemColNames = new Set(itemCols.map((c) => c.name));
  if (!itemColNames.has('offline_html')) {
    await db.execAsync(`ALTER TABLE items ADD COLUMN offline_html TEXT`);
  }
  if (!itemColNames.has('read_at')) {
    await db.execAsync(`ALTER TABLE items ADD COLUMN read_at INTEGER`);
    await db.runAsync(
      `UPDATE items SET read_at = ? WHERE is_read = 1 AND read_at IS NULL`,
      Date.now()
    );
  }

  await db.execAsync(`
    CREATE TABLE IF NOT EXISTS cleaned_items (
      feed_id INTEGER NOT NULL,
      guid TEXT NOT NULL,
      PRIMARY KEY (feed_id, guid),
      FOREIGN KEY (feed_id) REFERENCES feeds(id) ON DELETE CASCADE
    );
  `);

  const automationCols = await db.getAllAsync<{ name: string }>(
    `PRAGMA table_info(automations)`
  );
  const automationColNames = new Set(automationCols.map((c) => c.name));
  if (!automationColNames.has('enabled')) {
    await db.execAsync(
      `ALTER TABLE automations ADD COLUMN enabled INTEGER NOT NULL DEFAULT 1`
    );
  }
}
