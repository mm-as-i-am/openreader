import { XMLParser, XMLBuilder } from 'fast-xml-parser';
import type { SQLiteDatabase } from 'expo-sqlite';
import { listFeeds } from '@/db/feeds';
import { withAutomationUpdate } from '@/services/automations';
import { subscribeToFeed } from '@/services/refresh';

export type OpmlOutline = {
  title: string;
  xmlUrl: string;
  htmlUrl?: string | null;
};

function asArray<T>(value: T | T[] | undefined | null): T[] {
  if (!value) return [];
  return Array.isArray(value) ? value : [value];
}

function collectOutlines(node: unknown, out: OpmlOutline[]): void {
  if (!node || typeof node !== 'object') return;
  const record = node as Record<string, unknown>;
  const xmlUrl =
    (typeof record['@_xmlUrl'] === 'string' && record['@_xmlUrl']) ||
    (typeof record['@_xmlurl'] === 'string' && record['@_xmlurl']) ||
    null;
  if (xmlUrl) {
    const title =
      (typeof record['@_title'] === 'string' && record['@_title']) ||
      (typeof record['@_text'] === 'string' && record['@_text']) ||
      xmlUrl;
    const htmlUrl =
      (typeof record['@_htmlUrl'] === 'string' && record['@_htmlUrl']) ||
      (typeof record['@_htmlurl'] === 'string' && record['@_htmlurl']) ||
      null;
    out.push({ title, xmlUrl, htmlUrl });
  }
  for (const child of asArray(record.outline)) {
    collectOutlines(child, out);
  }
}

export function parseOpml(xml: string): OpmlOutline[] {
  const parser = new XMLParser({
    ignoreAttributes: false,
    attributeNamePrefix: '@_',
  });
  const doc = parser.parse(xml) as {
    opml?: { body?: unknown };
  };
  if (!doc || typeof doc !== 'object' || !doc.opml || typeof doc.opml !== 'object') {
    throw new Error('invalid_opml');
  }
  const out: OpmlOutline[] = [];
  collectOutlines(doc.opml.body, out);
  const seen = new Set<string>();
  return out.filter((row) => {
    if (!row.xmlUrl || seen.has(row.xmlUrl)) return false;
    seen.add(row.xmlUrl);
    return true;
  });
}

export function serializeOpml(
  feeds: Array<{ title: string; feed_url: string; site_url?: string | null }>
): string {
  const outlines = feeds.map((feed) => ({
    '@_text': feed.title,
    '@_title': feed.title,
    '@_type': 'rss',
    '@_xmlUrl': feed.feed_url,
    ...(feed.site_url ? { '@_htmlUrl': feed.site_url } : {}),
  }));

  const builder = new XMLBuilder({
    ignoreAttributes: false,
    attributeNamePrefix: '@_',
    format: true,
  });

  return (
    '<?xml version="1.0" encoding="UTF-8"?>\n' +
    builder.build({
      opml: {
        '@_version': '2.0',
        head: { title: 'Feedr subscriptions' },
        body: { outline: outlines },
      },
    })
  );
}

export type OpmlImportProgress = {
  current: number;
  total: number;
  title: string;
};

export async function importOpml(
  db: SQLiteDatabase,
  xml: string,
  onProgress?: (progress: OpmlImportProgress) => void
): Promise<{ imported: number; failed: number }> {
  const outlines = parseOpml(xml);
  return withAutomationUpdate(async () => {
    let imported = 0;
    let failed = 0;
    for (let index = 0; index < outlines.length; index += 1) {
      const outline = outlines[index];
      onProgress?.({
        current: index + 1,
        total: outlines.length,
        title: outline.title,
      });
      try {
        await subscribeToFeed(db, outline.xmlUrl);
        imported += 1;
      } catch {
        failed += 1;
      }
    }
    return { imported, failed };
  });
}

export async function exportOpml(db: SQLiteDatabase): Promise<string> {
  const feeds = await listFeeds(db);
  return serializeOpml(feeds);
}
