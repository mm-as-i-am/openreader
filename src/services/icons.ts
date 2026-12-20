import { Platform } from 'react-native';
import { Directory, File, Paths } from 'expo-file-system';
import type { SQLiteDatabase } from 'expo-sqlite';
import { loadPrefsFromStorage } from '@/context/PrefsContext';
import { getFeed, updateFeedIcon } from '@/db/feeds';
import { faviconUrl, isDuckDuckGoFaviconUrl } from '@/utils/urls';

function iconsDir(): Directory {
  const dir = new Directory(Paths.document, 'feed-icons');
  if (!dir.exists) {
    dir.create();
  }
  return dir;
}

function extensionFor(url: string, contentType: string | null): string {
  const fromType = contentType?.split(';')[0]?.trim().toLowerCase();
  if (fromType === 'image/png') return 'png';
  if (fromType === 'image/jpeg' || fromType === 'image/jpg') return 'jpg';
  if (fromType === 'image/webp') return 'webp';
  if (fromType === 'image/gif') return 'gif';
  if (fromType === 'image/x-icon' || fromType === 'image/vnd.microsoft.icon') return 'ico';
  if (fromType === 'image/svg+xml') return 'svg';
  const path = url.split('?')[0] ?? url;
  const match = path.match(/\.([a-zA-Z0-9]+)$/);
  if (match) return match[1].toLowerCase();
  return 'png';
}

function isRemoteOrProxyPath(path: string): boolean {
  return (
    path.startsWith('/api/') ||
    path.startsWith('http://') ||
    path.startsWith('https://') ||
    path.startsWith('blob:') ||
    path.startsWith('data:')
  );
}

function proxyIconDisplayUrl(source: string): string {
  return `/api/feed/icon?${new URLSearchParams({ url: source }).toString()}`;
}

async function verifyIconViaProxy(source: string): Promise<boolean> {
  const response = await fetch(proxyIconDisplayUrl(source));
  if (!response.ok) return false;
  const contentType = response.headers.get('content-type') ?? '';
  if (contentType.includes('text/html') || contentType.includes('application/json')) {
    return false;
  }
  const bytes = new Uint8Array(await response.arrayBuffer());
  return bytes.byteLength > 0;
}

async function downloadIconToFile(
  source: string,
  destination: File
): Promise<{ uri: string; contentType: string | null }> {
  const downloaded = await File.downloadFileAsync(source, destination, {
    idempotent: true,
  });
  return { uri: downloaded.uri, contentType: null };
}

function hasCachedIcon(
  feed: { icon_path: string | null; icon_source_url: string | null },
  preferredSource: string | undefined
): boolean {
  if (!feed.icon_path) return false;
  const sameSource =
    Boolean(feed.icon_source_url) &&
    Boolean(preferredSource) &&
    feed.icon_source_url === preferredSource;

  if (isRemoteOrProxyPath(feed.icon_path)) {
    return sameSource || !preferredSource;
  }

  try {
    const existing = new File(feed.icon_path);
    if (!existing.exists) return false;
    return sameSource || !preferredSource;
  } catch {
    return false;
  }
}

type EnsureOptions = {
  force?: boolean;
};

export async function ensureFeedIcon(
  db: SQLiteDatabase,
  feedId: number,
  candidates: Array<string | null | undefined>,
  options?: EnsureOptions
): Promise<boolean> {
  const feed = await getFeed(db, feedId);
  if (!feed) return false;

  const prefs = await loadPrefsFromStorage();
  const ddg = prefs.loadFaviconDuckDuckGo
    ? faviconUrl(feed.site_url) ?? faviconUrl(feed.feed_url)
    : null;
  const unique = [
    ...new Set(
      [
        ...candidates.filter((c): c is string => Boolean(c)),
        ddg,
      ]
        .filter((c): c is string => Boolean(c))
        .filter((c) => prefs.loadFaviconDuckDuckGo || !isDuckDuckGoFaviconUrl(c))
    ),
  ];

  if (!unique.length) return false;

  if (!options?.force && hasCachedIcon(feed, unique[0])) {
    return true;
  }

  if (Platform.OS === 'web') {
    for (const source of unique) {
      try {
        const ok = await verifyIconViaProxy(source);
        if (!ok) continue;
        await updateFeedIcon(db, feedId, source, proxyIconDisplayUrl(source));
        return true;
      } catch {
        // try next candidate
      }
    }
    return false;
  }

  for (const source of unique) {
    try {
      const guessedExt = extensionFor(source, null);
      const destination = new File(iconsDir(), `${feedId}.${guessedExt}`);
      if (destination.exists) {
        destination.delete();
      }
      if (feed.icon_path && feed.icon_path !== destination.uri && !isRemoteOrProxyPath(feed.icon_path)) {
        try {
          const old = new File(feed.icon_path);
          if (old.exists) old.delete();
        } catch {
          // ignore
        }
      }
      const downloaded = await downloadIconToFile(source, destination);
      const ext = extensionFor(source, downloaded.contentType);
      let finalUri = downloaded.uri;
      if (ext !== guessedExt) {
        const renamed = new File(iconsDir(), `${feedId}.${ext}`);
        if (renamed.exists) renamed.delete();
        await destination.move(renamed);
        finalUri = renamed.uri;
      }
      await updateFeedIcon(db, feedId, source, finalUri);
      return true;
    } catch {
      // try next candidate
    }
  }
  return false;
}

/** Forced DuckDuckGo icon lookup for an existing feed. */
export async function findFeedIconFromSite(
  db: SQLiteDatabase,
  feedId: number
): Promise<boolean> {
  const prefs = await loadPrefsFromStorage();
  if (!prefs.loadFaviconDuckDuckGo) return false;
  const feed = await getFeed(db, feedId);
  if (!feed) return false;
  const ddg = faviconUrl(feed.site_url) ?? faviconUrl(feed.feed_url);
  if (!ddg) return false;
  return ensureFeedIcon(db, feedId, [ddg], { force: true });
}

export async function deleteFeedIconFile(iconPath: string | null | undefined): Promise<void> {
  if (!iconPath || isRemoteOrProxyPath(iconPath)) return;
  if (Platform.OS === 'web') return;
  try {
    const file = new File(iconPath);
    if (file.exists) file.delete();
  } catch {
    // ignore
  }
}
