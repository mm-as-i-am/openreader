import type { SQLiteDatabase } from 'expo-sqlite';
import { loadPrefsFromStorage } from '@/context/PrefsContext';
import { listAutomations, type AutomationWithTags } from '@/db/automations';
import { addItemTags } from '@/db/tags';
import { saveArticleForOffline } from '@/services/itemCache';
import { notifyAutomationMatches } from '@/services/notify';
import { likePattern, parseSearchTerms, SEARCH_TERM_SQL } from '@/utils/searchQuery';

type ApplyOptions = {
  feedId?: number;
  collectNotify?: boolean;
};

let updateDepth = 0;
const pendingNotifyItemIds = new Set<number>();

async function matchingItemIds(
  db: SQLiteDatabase,
  query: string,
  feedId?: number
): Promise<number[]> {
  const terms = parseSearchTerms(query);
  if (terms.length === 0) return [];
  const clauses: string[] = [];
  const params: (string | number)[] = [];
  if (feedId != null) {
    clauses.push('items.feed_id = ?');
    params.push(feedId);
  }
  for (const term of terms) {
    const like = likePattern(term);
    clauses.push(SEARCH_TERM_SQL);
    params.push(like, like, like);
  }
  const rows = await db.getAllAsync<{ id: number }>(
    `SELECT items.id FROM items WHERE ${clauses.join(' AND ')}`,
    ...params
  );
  return rows.map((row) => row.id);
}

async function applyRule(
  db: SQLiteDatabase,
  rule: AutomationWithTags,
  options: ApplyOptions
): Promise<number[]> {
  if (rule.tag_ids.length === 0) return [];
  const itemIds = await matchingItemIds(db, rule.query, options.feedId);
  const newlyTagged: number[] = [];
  for (const itemId of itemIds) {
    const added = await addItemTags(db, itemId, rule.tag_ids);
    if (added > 0) {
      newlyTagged.push(itemId);
      try {
        await saveArticleForOffline(db, itemId);
      } catch {
        // tagging should still succeed if offline save fails
      }
    }
  }
  return newlyTagged;
}

export async function applyAutomations(
  db: SQLiteDatabase,
  options: ApplyOptions = {}
): Promise<number[]> {
  const rules = await listAutomations(db);
  const notifyIds = new Set<number>();
  for (const rule of rules) {
    if (!rule.enabled) continue;
    const tagged = await applyRule(db, rule, options);
    if (options.collectNotify && rule.notify) {
      for (const itemId of tagged) notifyIds.add(itemId);
    }
  }
  return [...notifyIds];
}

export async function applyAutomationToStoredArticles(
  db: SQLiteDatabase,
  automationId: number
): Promise<void> {
  const rules = await listAutomations(db);
  const rule = rules.find((entry) => entry.id === automationId);
  if (!rule || !rule.enabled) return;
  await applyRule(db, rule, { collectNotify: false });
}

async function flushAutomationNotifications(): Promise<void> {
  const count = pendingNotifyItemIds.size;
  pendingNotifyItemIds.clear();
  if (count <= 0) return;
  try {
    const prefs = await loadPrefsFromStorage();
    await notifyAutomationMatches(prefs, count);
  } catch {
    // notifications must not fail a feed update
  }
}

export async function applyAutomationsAfterFeedUpdate(
  db: SQLiteDatabase,
  feedId: number
): Promise<void> {
  const tagged = await applyAutomations(db, { feedId, collectNotify: true });
  for (const itemId of tagged) pendingNotifyItemIds.add(itemId);
  if (updateDepth === 0) {
    await flushAutomationNotifications();
  }
}

export async function withAutomationUpdate<T>(
  work: () => Promise<T>
): Promise<T> {
  updateDepth += 1;
  try {
    return await work();
  } finally {
    updateDepth -= 1;
    if (updateDepth === 0) {
      await flushAutomationNotifications();
    }
  }
}
