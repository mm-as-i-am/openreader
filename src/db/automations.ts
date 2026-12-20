import type { SQLiteDatabase } from 'expo-sqlite';

export type Automation = {
  id: number;
  query: string;
  notify: number;
  enabled: number;
};

export type AutomationWithTags = Automation & {
  tag_ids: number[];
  tag_names: string;
};

type AutomationRow = {
  id: number;
  query: string;
  notify: number;
  enabled: number;
  tag_ids: string | null;
  tag_names: string | null;
};

function parseIdList(value: string | null): number[] {
  if (!value) return [];
  return value
    .split(',')
    .map((part) => Number(part))
    .filter((id) => Number.isFinite(id));
}

function mapAutomation(row: AutomationRow): AutomationWithTags {
  return {
    id: row.id,
    query: row.query,
    notify: row.notify,
    enabled: row.enabled,
    tag_ids: parseIdList(row.tag_ids),
    tag_names: row.tag_names ?? '',
  };
}

const AUTOMATION_SELECT = `
  SELECT
    automations.id,
    automations.query,
    automations.notify,
    automations.enabled,
    (
      SELECT GROUP_CONCAT(tag_id) FROM (
        SELECT automation_tags.tag_id AS tag_id
        FROM automation_tags
        INNER JOIN tags ON tags.id = automation_tags.tag_id
        WHERE automation_tags.automation_id = automations.id
        ORDER BY tags.name COLLATE NOCASE ASC
      )
    ) AS tag_ids,
    (
      SELECT GROUP_CONCAT(name, ', ') FROM (
        SELECT tags.name AS name
        FROM automation_tags
        INNER JOIN tags ON tags.id = automation_tags.tag_id
        WHERE automation_tags.automation_id = automations.id
        ORDER BY tags.name COLLATE NOCASE ASC
      )
    ) AS tag_names
  FROM automations
`;

export async function listAutomations(
  db: SQLiteDatabase
): Promise<AutomationWithTags[]> {
  const rows = await db.getAllAsync<AutomationRow>(
    `${AUTOMATION_SELECT}
     ORDER BY automations.query COLLATE NOCASE ASC, automations.id ASC`
  );
  return rows.map(mapAutomation);
}

export async function getAutomation(
  db: SQLiteDatabase,
  id: number
): Promise<AutomationWithTags | null> {
  const row = await db.getFirstAsync<AutomationRow>(
    `${AUTOMATION_SELECT} WHERE automations.id = ?`,
    id
  );
  return row ? mapAutomation(row) : null;
}

export async function findAutomationByQuery(
  db: SQLiteDatabase,
  query: string
): Promise<AutomationWithTags | null> {
  const trimmed = query.trim();
  if (!trimmed) return null;
  const row = await db.getFirstAsync<AutomationRow>(
    `${AUTOMATION_SELECT}
     WHERE automations.query = ? COLLATE NOCASE
     ORDER BY automations.id ASC
     LIMIT 1`,
    trimmed
  );
  return row ? mapAutomation(row) : null;
}

export async function listAutomationTagIds(
  db: SQLiteDatabase,
  automationId: number
): Promise<number[]> {
  const rows = await db.getAllAsync<{ tag_id: number }>(
    `SELECT tag_id FROM automation_tags WHERE automation_id = ?`,
    automationId
  );
  return rows.map((row) => row.tag_id);
}

async function replaceAutomationTags(
  db: SQLiteDatabase,
  automationId: number,
  tagIds: number[]
): Promise<void> {
  const unique = [...new Set(tagIds)];
  await db.runAsync(
    `DELETE FROM automation_tags WHERE automation_id = ?`,
    automationId
  );
  for (const tagId of unique) {
    await db.runAsync(
      `INSERT OR IGNORE INTO automation_tags (automation_id, tag_id) VALUES (?, ?)`,
      automationId,
      tagId
    );
  }
}

export async function createAutomation(
  db: SQLiteDatabase,
  query: string,
  tagIds: number[],
  notify: boolean
): Promise<number | null> {
  const trimmed = query.trim();
  const unique = [...new Set(tagIds)];
  if (!trimmed || unique.length === 0) return null;
  let id = 0;
  await db.withTransactionAsync(async () => {
    const result = await db.runAsync(
      `INSERT INTO automations (query, notify, enabled) VALUES (?, ?, 1)`,
      trimmed,
      notify ? 1 : 0
    );
    id = result.lastInsertRowId;
    await replaceAutomationTags(db, id, unique);
  });
  return id || null;
}

export async function updateAutomation(
  db: SQLiteDatabase,
  id: number,
  query: string,
  tagIds: number[],
  notify: boolean
): Promise<boolean> {
  const trimmed = query.trim();
  const unique = [...new Set(tagIds)];
  if (!trimmed || unique.length === 0) return false;
  await db.withTransactionAsync(async () => {
    await db.runAsync(
      `UPDATE automations SET query = ?, notify = ? WHERE id = ?`,
      trimmed,
      notify ? 1 : 0,
      id
    );
    await replaceAutomationTags(db, id, unique);
  });
  return true;
}

export async function deleteAutomation(
  db: SQLiteDatabase,
  id: number
): Promise<void> {
  await db.runAsync(`DELETE FROM automations WHERE id = ?`, id);
}

function uniqueIds(ids: number[]): number[] {
  return [...new Set(ids)].filter((id) => Number.isFinite(id));
}

export async function deleteAutomations(
  db: SQLiteDatabase,
  ids: number[]
): Promise<void> {
  for (const id of uniqueIds(ids)) {
    await deleteAutomation(db, id);
  }
}

export async function setAutomationsEnabled(
  db: SQLiteDatabase,
  ids: number[],
  enabled: boolean
): Promise<void> {
  const value = enabled ? 1 : 0;
  for (const id of uniqueIds(ids)) {
    await db.runAsync(`UPDATE automations SET enabled = ? WHERE id = ?`, value, id);
  }
}

export async function listAutomationsForTags(
  db: SQLiteDatabase,
  tagIds: number[]
): Promise<AutomationWithTags[]> {
  const unique = uniqueIds(tagIds);
  if (unique.length === 0) return [];
  const placeholders = unique.map(() => '?').join(', ');
  const rows = await db.getAllAsync<AutomationRow>(
    `${AUTOMATION_SELECT}
     WHERE automations.id IN (
       SELECT automation_id FROM automation_tags WHERE tag_id IN (${placeholders})
     )
     ORDER BY automations.query COLLATE NOCASE ASC, automations.id ASC`,
    ...unique
  );
  return rows.map(mapAutomation);
}

export async function pruneAutomationsWithoutTags(
  db: SQLiteDatabase
): Promise<void> {
  await db.runAsync(
    `DELETE FROM automations
     WHERE NOT EXISTS (
       SELECT 1 FROM automation_tags
       WHERE automation_tags.automation_id = automations.id
     )`
  );
}
