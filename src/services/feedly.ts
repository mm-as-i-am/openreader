import { Platform } from 'react-native';
import { feedlyLocaleHint } from '@/i18n';
import { stripFeedPrefix } from '@/utils/urls';

export type FeedlySearchResult = {
  title: string;
  feedUrl: string;
  website: string | null;
  description: string | null;
  iconUrl: string | null;
  language: string | null;
  contentType: string | null;
  featured: boolean;
  subscribers: number;
  lastUpdated: number | null;
};

type FeedlyApiResult = {
  title?: string;
  feedId?: string;
  website?: string;
  description?: string;
  iconUrl?: string;
  visualUrl?: string;
  language?: string;
  contentType?: string;
  featured?: boolean;
  curated?: boolean;
  subscribers?: number;
  lastUpdated?: number;
  velocity?: number;
};

const NINETY_DAYS_MS = 90 * 24 * 60 * 60 * 1000;

function searchUrl(query: string, feedlyLocale: string, count: number): string {
  const params = new URLSearchParams({
    query,
    count: String(count),
    locale: feedlyLocale,
  });

  if (Platform.OS === 'web') {
    return `/api/feedly/search?${params.toString()}`;
  }

  return `https://cloud.feedly.com/v3/search/feeds?${params.toString()}`;
}

function contentTypeRank(contentType: string | null): number {
  switch (contentType) {
    case 'article':
      return 0;
    case 'longform':
      return 1;
    case 'videos':
      return 2;
    case 'audio':
      return 3;
    default:
      return 4;
  }
}

function rankResults(results: FeedlySearchResult[]): FeedlySearchResult[] {
  const now = Date.now();
  return [...results].sort((a, b) => {
    if (a.featured !== b.featured) return a.featured ? -1 : 1;

    const aType = contentTypeRank(a.contentType);
    const bType = contentTypeRank(b.contentType);
    if (aType !== bType) return aType - bType;

    const aFresh = a.lastUpdated != null && now - a.lastUpdated < NINETY_DAYS_MS;
    const bFresh = b.lastUpdated != null && now - b.lastUpdated < NINETY_DAYS_MS;
    if (aFresh !== bFresh) return aFresh ? -1 : 1;

    if (b.subscribers !== a.subscribers) return b.subscribers - a.subscribers;

    return (b.lastUpdated ?? 0) - (a.lastUpdated ?? 0);
  });
}

export async function searchFeedly(
  query: string,
  uiLocale: 'en' | 'de',
  count = 20
): Promise<FeedlySearchResult[]> {
  const locale = feedlyLocaleHint(uiLocale);
  const response = await fetch(searchUrl(query, locale, count), {
    headers: { Accept: 'application/json' },
  });

  if (response.status === 429) {
    const error = new Error('rate_limited');
    throw error;
  }
  if (!response.ok) {
    throw new Error('search_failed');
  }

  const data = (await response.json()) as { results?: FeedlyApiResult[] };
  const mapped = (data.results ?? [])
    .map((result) => {
      const feedUrl = result.feedId ? stripFeedPrefix(result.feedId) : null;
      if (!feedUrl) return null;
      return {
        title: result.title || feedUrl,
        feedUrl,
        website: result.website ?? null,
        description: result.description ?? null,
        iconUrl: result.iconUrl || result.visualUrl || null,
        language: result.language ?? null,
        contentType: result.contentType ?? null,
        featured: Boolean(result.featured || result.curated),
        subscribers: result.subscribers ?? 0,
        lastUpdated: result.lastUpdated ?? null,
      } satisfies FeedlySearchResult;
    })
    .filter((row): row is FeedlySearchResult => row != null);

  return rankResults(mapped);
}
