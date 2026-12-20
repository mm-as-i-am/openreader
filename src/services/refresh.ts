import { Platform } from 'react-native';
import type { SQLiteDatabase } from 'expo-sqlite';
import {
  feedsNeedingRefresh,
  getFeed,
  getFeedByUrl,
  insertFeed,
  updateFeedMeta,
} from '@/db/feeds';
import { pruneFeedToLimit, upsertItems } from '@/db/items';
import { discoverFeedUrlFromHtml, parseFeedXml } from '@/services/feedParser';
import { ensureFeedIcon } from '@/services/icons';
import {
  applyAutomationsAfterFeedUpdate,
  withAutomationUpdate,
} from '@/services/automations';
import { enqueueUnreadCacheForFeed } from '@/services/itemCache';

const REFRESH_GATE_MS = 30_000;

const FEED_ACCEPT =
  'text/html,application/xhtml+xml,application/rss+xml,application/atom+xml,application/xml,text/xml,*/*';

/** Browser-like UA so hosts that block OkHttp/RN defaults still serve feeds. */
const FEED_USER_AGENT =
  'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36 OpenReader/1.0';

type FeedFetchResult = {
  status: number;
  body: string;
  etag: string | null;
  lastModified: string | null;
  finalUrl: string;
};

function assertFetchOk(fetched: FeedFetchResult): void {
  if (fetched.status === 304) return;
  if (fetched.status >= 400) {
    throw new Error('fetch_failed');
  }
}

async function fetchFeedBody(
  feedUrl: string,
  etag?: string | null,
  lastModified?: string | null
): Promise<FeedFetchResult> {
  if (Platform.OS === 'web') {
    const params = new URLSearchParams({ url: feedUrl });
    if (etag) params.set('etag', etag);
    if (lastModified) params.set('lastModified', lastModified);
    const response = await fetch(`/api/feed/fetch?${params.toString()}`);
    if (!response.ok) {
      throw new Error('fetch_failed');
    }
    const payload = (await response.json()) as FeedFetchResult;
    return {
      status: payload.status,
      body: payload.body ?? '',
      etag: payload.etag ?? null,
      lastModified: payload.lastModified ?? null,
      finalUrl: payload.finalUrl || feedUrl,
    };
  }

  const headers: Record<string, string> = {
    Accept: FEED_ACCEPT,
    'User-Agent': FEED_USER_AGENT,
  };
  if (etag) headers['If-None-Match'] = etag;
  if (lastModified) headers['If-Modified-Since'] = lastModified;

  const response = await fetch(feedUrl, { headers, redirect: 'follow' });
  const body = await response.text();
  return {
    status: response.status,
    body,
    etag: response.headers.get('etag'),
    lastModified: response.headers.get('last-modified'),
    finalUrl: response.url || feedUrl,
  };
}

export async function resolveAndParseFeed(inputUrl: string) {
  let url = inputUrl.trim();
  let fetched = await fetchFeedBody(url);
  assertFetchOk(fetched);

  const looksXml =
    fetched.body.includes('<rss') ||
    fetched.body.includes('<feed') ||
    fetched.body.includes('rdf:RDF') ||
    fetched.body.includes('<RDF');

  if (!looksXml) {
    const discovered = discoverFeedUrlFromHtml(fetched.body, fetched.finalUrl);
    if (!discovered) {
      throw new Error('invalid_feed');
    }
    url = discovered;
    fetched = await fetchFeedBody(url);
    assertFetchOk(fetched);
  }

  const parsed = parseFeedXml(fetched.body, url);
  return { url, parsed, fetched };
}

export async function subscribeToFeed(
  db: SQLiteDatabase,
  feedUrl: string,
  iconHint?: string | null
): Promise<number> {
  return withAutomationUpdate(async () => {
    const existing = await getFeedByUrl(db, feedUrl);
    if (existing) {
      await refreshFeed(db, existing.id, true);
      return existing.id;
    }

    const { url, parsed, fetched } = await resolveAndParseFeed(feedUrl);
    const stillExists = await getFeedByUrl(db, url);
    if (stillExists) {
      await refreshFeed(db, stillExists.id, true);
      return stillExists.id;
    }

    const feedId = await insertFeed(db, {
      title: parsed.title,
      feed_url: url,
      site_url: parsed.siteUrl,
      description: parsed.description,
      icon_source_url: iconHint ?? parsed.iconUrl,
    });

    await upsertItems(db, feedId, parsed.items);
    await updateFeedMeta(db, feedId, {
      etag: fetched.etag,
      last_modified: fetched.lastModified,
      last_fetched_at: Date.now(),
    });
    await ensureFeedIcon(db, feedId, [iconHint, parsed.iconUrl]);
    void enqueueUnreadCacheForFeed(db, feedId);
    await applyAutomationsAfterFeedUpdate(db, feedId);
    return feedId;
  });
}

export async function refreshFeed(
  db: SQLiteDatabase,
  feedId: number,
  force = false,
  articleLimit?: number
): Promise<number> {
  const feed = await getFeed(db, feedId);
  if (!feed) return 0;

  if (
    !force &&
    feed.last_fetched_at != null &&
    Date.now() - feed.last_fetched_at < REFRESH_GATE_MS
  ) {
    return 0;
  }

  const fetched = await fetchFeedBody(
    feed.feed_url,
    force ? null : feed.etag,
    force ? null : feed.last_modified
  );

  if (fetched.status === 304) {
    await updateFeedMeta(db, feedId, { last_fetched_at: Date.now() });
    return 0;
  }

  if (fetched.status >= 400) {
    throw new Error('fetch_failed');
  }

  const parsed = parseFeedXml(fetched.body, feed.feed_url);
  const inserted = await upsertItems(db, feedId, parsed.items);
  if (articleLimit != null) {
    await pruneFeedToLimit(db, feedId, articleLimit);
  }
  await updateFeedMeta(db, feedId, {
    site_url: parsed.siteUrl ?? feed.site_url,
    description: parsed.description ?? feed.description,
    etag: fetched.etag,
    last_modified: fetched.lastModified,
    last_fetched_at: Date.now(),
  });
  await ensureFeedIcon(db, feedId, [feed.icon_source_url, parsed.iconUrl]);
  void enqueueUnreadCacheForFeed(db, feedId);
  await applyAutomationsAfterFeedUpdate(db, feedId);
  return inserted;
}

export async function refreshAllStaleFeeds(
  db: SQLiteDatabase,
  options?: { articleLimit?: number; gateMs?: number }
): Promise<number> {
  return withAutomationUpdate(async () => {
    const gate = options?.gateMs ?? REFRESH_GATE_MS;
    const feeds = await feedsNeedingRefresh(db, gate);
    let inserted = 0;
    for (const feed of feeds) {
      try {
        inserted += await refreshFeed(db, feed.id, true, options?.articleLimit);
      } catch {
        // continue remaining feeds
      }
    }
    return inserted;
  });
}

export { REFRESH_GATE_MS };
