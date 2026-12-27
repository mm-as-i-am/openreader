import { DatabaseSync } from 'node:sqlite';
import type { SQLiteDatabase } from 'expo-sqlite';
import { migrate } from '@/db/schema';
import { insertFeed } from '@/db/feeds';
import { markAllRead, upsertItems, type ParsedItemInput } from '@/db/items';
import { runArticleCleanup } from '@/services/cleanup';

jest.mock('@/db/media', () => ({
  purgeItemCache: jest.fn(async () => undefined),
  purgeItemCaches: jest.fn(async () => undefined),
}));

type SqlParam = string | number | null;

function createMemoryDb(): SQLiteDatabase {
  const sqlite = new DatabaseSync(':memory:');

  const flatten = (params: unknown[]): SqlParam[] => {
    if (params.length === 1 && Array.isArray(params[0])) {
      return params[0] as SqlParam[];
    }
    return params as SqlParam[];
  };

  const db = {
    execAsync: async (sql: string) => {
      sqlite.exec(sql);
    },
    runAsync: async (sql: string, ...params: unknown[]) => {
      const result = sqlite.prepare(sql).run(...flatten(params));
      return {
        lastInsertRowId: Number(result.lastInsertRowid),
        changes: Number(result.changes),
      };
    },
    getAllAsync: async <T>(sql: string, ...params: unknown[]) => {
      return sqlite.prepare(sql).all(...flatten(params)) as T[];
    },
    getFirstAsync: async <T>(sql: string, ...params: unknown[]) => {
      return (sqlite.prepare(sql).get(...flatten(params)) as T | undefined) ?? null;
    },
    withTransactionAsync: async (fn: () => Promise<void>) => {
      sqlite.exec('BEGIN');
      try {
        await fn();
        sqlite.exec('COMMIT');
      } catch (error) {
        sqlite.exec('ROLLBACK');
        throw error;
      }
    },
  };

  return db as unknown as SQLiteDatabase;
}

function krebsLikeItems(now: number): ParsedItemInput[] {
  const agesDays = [1.4, 7.3, 11.8, 14.4, 20.7, 32.4, 35.3, 41.6, 42.5, 48.2];
  return agesDays.map((age, index) => ({
    guid: `https://krebsonsecurity.com/?p=${74848 - index}`,
    title: `Krebs post ${index + 1}`,
    url: `https://krebsonsecurity.com/post-${index + 1}`,
    published_at: now - age * 24 * 60 * 60 * 1000,
  }));
}

describe('read cleanup', () => {
  it('keeps freshly marked-read Krebs-like articles even when published over a week ago', async () => {
    const db = createMemoryDb();
    await migrate(db);
    const feedId = await insertFeed(db, {
      title: 'Krebs on Security',
      feed_url: 'https://krebsonsecurity.com/feed/',
    });
    const now = Date.now();
    const items = krebsLikeItems(now);
    await upsertItems(db, feedId, items);
    await markAllRead(db, feedId);

    await runArticleCleanup(db, {
      cleanupReadAge: '1w',
      cleanupUnreadAge: 'never',
      keepStarredOnCleanup: true,
    });

    const remaining = await db.getAllAsync<{ guid: string; is_read: number }>(
      `SELECT guid, is_read FROM items WHERE feed_id = ? ORDER BY published_at DESC`,
      feedId
    );
    expect(remaining).toHaveLength(10);
    expect(remaining.every((row) => row.is_read === 1)).toBe(true);
  });

  it('does not reinsert articles removed by read cleanup', async () => {
    const db = createMemoryDb();
    await migrate(db);
    const feedId = await insertFeed(db, {
      title: 'Krebs on Security',
      feed_url: 'https://krebsonsecurity.com/feed/',
    });
    const now = Date.now();
    const items = krebsLikeItems(now);
    await upsertItems(db, feedId, items);
    await markAllRead(db, feedId);
    await db.runAsync(
      `UPDATE items SET read_at = ? WHERE feed_id = ?`,
      now - 8 * 24 * 60 * 60 * 1000,
      feedId
    );

    await runArticleCleanup(db, {
      cleanupReadAge: '1w',
      cleanupUnreadAge: 'never',
      keepStarredOnCleanup: true,
    });

    const afterCleanup = await db.getAllAsync<{ id: number }>(
      `SELECT id FROM items WHERE feed_id = ?`,
      feedId
    );
    expect(afterCleanup).toHaveLength(0);

    const inserted = await upsertItems(db, feedId, items);
    expect(inserted).toBe(0);
    const afterRefresh = await db.getAllAsync<{ id: number }>(
      `SELECT id FROM items WHERE feed_id = ?`,
      feedId
    );
    expect(afterRefresh).toHaveLength(0);
  });
});

describe('read_at migration', () => {
  it('backfills read_at for articles already marked read', async () => {
    const db = createMemoryDb();
    await db.execAsync(`
      CREATE TABLE feeds (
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
        created_at INTEGER NOT NULL
      );
      CREATE TABLE items (
        id INTEGER PRIMARY KEY AUTOINCREMENT NOT NULL,
        feed_id INTEGER NOT NULL,
        guid TEXT NOT NULL,
        title TEXT NOT NULL,
        url TEXT,
        author TEXT,
        summary TEXT,
        content TEXT,
        image_url TEXT,
        published_at INTEGER,
        is_read INTEGER NOT NULL DEFAULT 0,
        is_starred INTEGER NOT NULL DEFAULT 0,
        UNIQUE (feed_id, guid)
      );
      CREATE TABLE automations (
        id INTEGER PRIMARY KEY AUTOINCREMENT NOT NULL,
        query TEXT NOT NULL,
        notify INTEGER NOT NULL DEFAULT 0
      );
    `);
    await db.runAsync(
      `INSERT INTO feeds (title, feed_url, created_at) VALUES (?, ?, ?)`,
      'Old',
      'https://example.com/feed',
      Date.now()
    );
    await db.runAsync(
      `INSERT INTO items (feed_id, guid, title, published_at, is_read)
       VALUES (1, 'old-guid', 'Old post', ?, 1)`,
      Date.now() - 30 * 24 * 60 * 60 * 1000
    );

    const before = Date.now();
    await migrate(db);
    const row = await db.getFirstAsync<{ read_at: number | null; is_read: number }>(
      `SELECT read_at, is_read FROM items WHERE guid = 'old-guid'`
    );
    expect(row?.is_read).toBe(1);
    expect(row?.read_at).toBeGreaterThanOrEqual(before);
  });
});
