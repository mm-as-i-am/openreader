import { Platform } from 'react-native';
import { Directory, File, Paths } from 'expo-file-system';
import type { SQLiteDatabase } from 'expo-sqlite';
import {
  listUnreadItemIdsNeedingCache,
  mediaMapForItem,
  upsertItemMedia,
  type MediaKind,
} from '@/db/media';
import { getItem, updateItemOfflineHtml } from '@/db/items';
import { loadPrefsFromStorage } from '@/context/PrefsContext';
import type { OfflineFormat } from '@/db/types';
import {
  allImageUrls,
  rewriteHtmlImageSrcs,
  sanitizePageHtml,
} from '@/utils/text';
import { absoluteUrl } from '@/utils/urls';

const MAX_INLINE_IMAGES = 12;
const CONCURRENCY = 2;

let queue: Array<{ db: SQLiteDatabase; itemId: number }> = [];
let active = 0;

function mediaDir(itemId: number): Directory {
  const root = new Directory(Paths.document, 'item-media');
  if (!root.exists) root.create();
  const dir = new Directory(root, String(itemId));
  if (!dir.exists) dir.create();
  return dir;
}

function extensionFor(url: string): string {
  const path = url.split('?')[0] ?? url;
  const match = path.match(/\.([a-zA-Z0-9]+)$/);
  if (match) {
    const ext = match[1].toLowerCase();
    if (['png', 'jpg', 'jpeg', 'gif', 'webp', 'svg', 'ico'].includes(ext)) {
      return ext === 'jpeg' ? 'jpg' : ext;
    }
  }
  return 'img';
}

async function fetchPageHtml(pageUrl: string): Promise<string | null> {
  try {
    if (Platform.OS === 'web') {
      const params = new URLSearchParams({ url: pageUrl });
      const response = await fetch(`/api/feed/fetch?${params.toString()}`);
      if (!response.ok) return null;
      const payload = (await response.json()) as {
        status?: number;
        body?: string;
        finalUrl?: string;
      };
      if ((payload.status ?? 500) >= 400 || !payload.body) return null;
      return payload.body;
    }

    const response = await fetch(pageUrl, {
      headers: { Accept: 'text/html,application/xhtml+xml,*/*' },
      redirect: 'follow',
    });
    if (!response.ok) return null;
    return await response.text();
  } catch {
    return null;
  }
}

async function ensureOfflineHtml(
  db: SQLiteDatabase,
  itemId: number,
  format: OfflineFormat
): Promise<string | null> {
  const item = await getItem(db, itemId);
  if (!item?.url) return item?.offline_html ?? null;
  if (item.offline_html) return item.offline_html;

  const raw = await fetchPageHtml(item.url);
  if (!raw) return null;

  const cleaned = sanitizePageHtml(raw, item.url, {
    stripImages: format === 'full_page_no_images',
  });
  if (!cleaned) return null;

  await updateItemOfflineHtml(db, itemId, cleaned);
  return cleaned;
}

async function downloadOne(
  db: SQLiteDatabase,
  itemId: number,
  sourceUrl: string,
  kind: MediaKind,
  index: number
): Promise<void> {
  if (!/^https?:\/\//i.test(sourceUrl)) return;
  if (Platform.OS === 'web') return;
  const dest = new File(mediaDir(itemId), `${kind}-${index}.${extensionFor(sourceUrl)}`);
  if (dest.exists) {
    await upsertItemMedia(db, itemId, sourceUrl, dest.uri, kind);
    return;
  }
  try {
    const downloaded = await File.downloadFileAsync(sourceUrl, dest, {
      idempotent: true,
    });
    await upsertItemMedia(db, itemId, sourceUrl, downloaded.uri, kind);
  } catch {
    // keep remote URL
  }
}

async function cacheImagesForItem(
  db: SQLiteDatabase,
  itemId: number,
  html: string | null,
  allowRead = false
): Promise<void> {
  const prefs = await loadPrefsFromStorage();
  if (!prefs.loadRemoteImages) return;

  const item = await getItem(db, itemId);
  if (!item || (item.is_read && !allowRead)) return;
  if (item.feed_load_images === 0) return;

  const base = item.url ?? '';
  const urls: Array<{ url: string; kind: MediaKind }> = [];

  if (item.image_url) {
    urls.push({
      url: absoluteUrl(base || item.image_url, item.image_url),
      kind: 'thumb',
    });
  }

  const inline = allImageUrls(html || item.content)
    .slice(0, MAX_INLINE_IMAGES)
    .map((src) => absoluteUrl(base || src, src));

  for (const url of inline) {
    if (!urls.some((entry) => entry.url === url)) {
      urls.push({
        url,
        kind:
          item.image_url && url === absoluteUrl(base || item.image_url, item.image_url)
            ? 'thumb'
            : 'inline',
      });
    }
  }

  if (!urls.length) return;

  let index = 0;
  for (const entry of urls) {
    await downloadOne(db, itemId, entry.url, entry.kind, index);
    index += 1;
  }
}

export async function cacheItemMedia(
  db: SQLiteDatabase,
  itemId: number
): Promise<void> {
  const item = await getItem(db, itemId);
  if (!item || item.is_read) return;

  const format = item.feed_offline_format ?? 'default';
  let htmlForImages: string | null = item.content;

  if (format === 'full_page' || format === 'full_page_no_images') {
    htmlForImages = await ensureOfflineHtml(db, itemId, format);
  }

  if (format === 'full_page_no_images') {
    return;
  }

  if (item.feed_load_images === 0 && format === 'default') {
    return;
  }

  await cacheImagesForItem(db, itemId, htmlForImages);
}

export async function saveArticleForOffline(
  db: SQLiteDatabase,
  itemId: number
): Promise<void> {
  const item = await getItem(db, itemId);
  if (!item) return;

  const format = item.feed_offline_format ?? 'default';
  let htmlForImages: string | null = item.content;

  if (format === 'full_page' || format === 'full_page_no_images') {
    htmlForImages = await ensureOfflineHtml(db, itemId, format);
  }

  if (format === 'full_page_no_images') {
    return;
  }

  if (item.feed_load_images === 0 && format === 'default') {
    return;
  }

  await cacheImagesForItem(db, itemId, htmlForImages, true);
}

function pump(): void {
  while (active < CONCURRENCY && queue.length) {
    const job = queue.shift();
    if (!job) break;
    active += 1;
    void cacheItemMedia(job.db, job.itemId)
      .catch(() => undefined)
      .finally(() => {
        active -= 1;
        pump();
      });
  }
}

export function enqueueItemCache(db: SQLiteDatabase, itemId: number): void {
  if (queue.some((job) => job.itemId === itemId)) return;
  queue.push({ db, itemId });
  pump();
}

export async function enqueueUnreadCacheForFeed(
  db: SQLiteDatabase,
  feedId?: number | null
): Promise<void> {
  const ids = await listUnreadItemIdsNeedingCache(db, feedId);
  for (const id of ids) {
    enqueueItemCache(db, id);
  }
}

export function resolveImageUri(
  remoteUrl: string | null | undefined,
  localPath: string | null | undefined
): string | null {
  if (localPath) return localPath;
  return remoteUrl ?? null;
}

export async function resolveItemHtml(
  db: SQLiteDatabase,
  itemId: number,
  html: string | null,
  baseUrl?: string | null
): Promise<string | null> {
  if (!html) return null;
  const map = await mediaMapForItem(db, itemId);
  if (!map.size) return html;
  const enriched = new Map(map);
  for (const [source, local] of map) {
    if (baseUrl) {
      enriched.set(absoluteUrl(baseUrl, source), local);
    }
  }
  return rewriteHtmlImageSrcs(html, enriched);
}
